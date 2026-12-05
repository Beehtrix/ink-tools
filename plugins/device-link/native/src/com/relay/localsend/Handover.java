package com.relay.localsend;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.UnsupportedEncodingException;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketException;
import java.net.SocketTimeoutException;
import java.net.URLDecoder;
import java.nio.charset.Charset;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.Locale;

/**
 * A one-time page on the local network that takes one account token from a phone (#714, owner
 * D173 B): Device Link shows its URL as a QR code, the phone opens it, pastes the token and sends
 * it. Plain HTTP, since a phone browser shows a full-page warning for the tablet's self-signed
 * certificate; the bounds are the 128-bit random path, the window, the single accept and the LAN
 * peer check, which `docs/security.md` records.
 *
 * <p>`GET <path>` serves the page JavaScript gave; `POST <path>` takes the form field `token`, at most
 * {@link #MAX_BODY_BYTES}: an empty one answers 400 with the page again, the first other one 200 with
 * the done page and goes to the {@link Sink}; every later request to the path answers 410. Any
 * other path answers 404, a larger body 413, a peer off the LAN 403. The window closes the listener.
 * Pure Java, so the JVM test runs it on loopback. Never logs a body, the path or a token.
 */
public final class Handover {
  /** The largest form body taken; a token is under 100 bytes. */
  public static final int MAX_BODY_BYTES = 4 * 1024;

  /** How long the page is open at most: five minutes, then the listener closes (#714). */
  public static final long WINDOW_MS = 5L * 60 * 1000;

  /** Random bytes in the path: 128 bits, so only the phone that read the code finds it. */
  static final int PATH_BYTES = 16;

  private static final Charset UTF_8 = Charset.forName("UTF-8");
  private static final SecureRandom RANDOM = new SecureRandom();
  private static final String FIELD = "token=";

  /** Told of the one accepted token, and when the window closed the listener first. */
  public interface Sink {
    void token(String token);

    void expired();
  }

  private final ServerSocket server;
  private final String path;
  private final String page;
  private final String done;
  private final Sink sink;
  private final long closesAt;
  private final Thread thread;
  private boolean taken;

  /**
   * Starts serving on `server` for `windowMs`; `page` is the form, `done` the answer to the
   * accepted token, both whole HTML documents.
   */
  public Handover(ServerSocket server, String page, String done, Sink sink, long windowMs) {
    this.server = server;
    this.path = "/" + randomHex(PATH_BYTES);
    this.page = page;
    this.done = done;
    this.sink = sink;
    this.closesAt = System.currentTimeMillis() + windowMs;
    this.thread =
        new Thread(
            new Runnable() {
              @Override
              public void run() {
                serve();
              }
            },
            "relay-handover");
    thread.setDaemon(true);
    thread.start();
  }

  /** A plain server socket on `bind`, port 0 picking a free one. */
  public static ServerSocket plainSocket(InetAddress bind, int port) throws IOException {
    ServerSocket socket = new ServerSocket();
    socket.setReuseAddress(true);
    socket.bind(new java.net.InetSocketAddress(bind, port));
    return socket;
  }

  /** The tablet's site-local IPv4 address, the one a phone on the same Wi-Fi reaches; null with none. */
  public static InetAddress lanAddress() throws SocketException {
    for (NetworkInterface face : Collections.list(NetworkInterface.getNetworkInterfaces())) {
      if (!face.isUp() || face.isLoopback()) {
        continue;
      }
      for (InetAddress address : Collections.list(face.getInetAddresses())) {
        if (address instanceof Inet4Address && address.isSiteLocalAddress()) {
          return address;
        }
      }
    }
    return null;
  }

  /** The page's URL on `host`, for the QR code. */
  public String url(String host) {
    return "http://" + host + ":" + server.getLocalPort() + path;
  }

  public int port() {
    return server.getLocalPort();
  }

  /** Stops serving; a closed handover answers nothing. */
  public void close() {
    try {
      server.close();
    } catch (IOException ignored) {
      // Closing is best effort.
    }
    thread.interrupt();
  }

  private void serve() {
    while (!server.isClosed()) {
      long left = closesAt - System.currentTimeMillis();
      Socket socket;
      try {
        if (left <= 0) {
          throw new SocketTimeoutException("the window closed");
        }
        server.setSoTimeout((int) Math.min(left, Integer.MAX_VALUE));
        socket = server.accept();
      } catch (SocketTimeoutException late) {
        close();
        sink.expired();
        return;
      } catch (IOException closed) {
        return;
      }
      try {
        socket.setSoTimeout(Timeouts.RECEIVER_READ_MS);
        handle(socket);
      } catch (Exception dropped) {
        // A broken connection ends that request only.
      } finally {
        try {
          socket.close();
        } catch (IOException ignored) {
          // Closing is best effort.
        }
      }
    }
  }

  private void handle(Socket socket) throws IOException {
    OutputStream out = socket.getOutputStream();
    if (!Receiver.isLocalPeer(socket.getInetAddress())) {
      respond(out, HttpURLConnection.HTTP_FORBIDDEN, "");
      return;
    }
    InputStream in = socket.getInputStream();
    Receiver.Request request = Receiver.readHead(in);
    if (request == null) {
      respond(out, HttpURLConnection.HTTP_BAD_REQUEST, "");
      return;
    }
    if (!request.path.equals(path)) {
      respond(out, HttpURLConnection.HTTP_NOT_FOUND, "");
      return;
    }
    boolean post = request.method.equals("POST");
    if (!post && !request.method.equals("GET")) {
      respond(out, HttpURLConnection.HTTP_BAD_METHOD, "");
      return;
    }
    synchronized (this) {
      if (taken) {
        respond(out, HttpURLConnection.HTTP_GONE, "");
        return;
      }
    }
    if (!post) {
      respond(out, HttpURLConnection.HTTP_OK, page);
      return;
    }
    ByteArrayOutputStream body = new ByteArrayOutputStream();
    if (!Receiver.copyBody(in, request, body, MAX_BODY_BYTES)) {
      respond(out, HttpURLConnection.HTTP_ENTITY_TOO_LARGE, "");
      return;
    }
    String token = tokenOf(new String(body.toByteArray(), UTF_8));
    if (token.isEmpty()) {
      respond(out, HttpURLConnection.HTTP_BAD_REQUEST, page);
      return;
    }
    synchronized (this) {
      if (taken) {
        respond(out, HttpURLConnection.HTTP_GONE, "");
        return;
      }
      taken = true;
    }
    respond(out, HttpURLConnection.HTTP_OK, done);
    sink.token(token);
  }

  /** The form's `token` field, URL-decoded and trimmed, so a pasted line break goes; empty when absent. */
  static String tokenOf(String form) {
    for (String pair : form.split("&")) {
      if (pair.startsWith(FIELD)) {
        try {
          return URLDecoder.decode(pair.substring(FIELD.length()), "UTF-8").trim();
        } catch (IllegalArgumentException | UnsupportedEncodingException malformed) {
          return "";
        }
      }
    }
    return "";
  }

  private static void respond(OutputStream out, int status, String body) throws IOException {
    byte[] bytes = body.getBytes(UTF_8);
    String head =
        "HTTP/1.1 "
            + status
            + " "
            + reason(status)
            + "\r\nContent-Type: text/html; charset=utf-8"
            + "\r\nContent-Length: "
            + bytes.length
            // The page posts only to itself, loads nothing, and is never cached or referred.
            + "\r\nContent-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; form-action 'self'"
            + "\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff"
            + "\r\nConnection: close\r\n\r\n";
    try {
      out.write(head.getBytes(UTF_8));
      out.write(bytes);
      out.flush();
    } catch (SocketException gone) {
      // The phone left; nothing to tell it.
    }
  }

  private static String reason(int status) {
    switch (status) {
      case HttpURLConnection.HTTP_OK:
        return "OK";
      case HttpURLConnection.HTTP_BAD_REQUEST:
        return "Bad Request";
      case HttpURLConnection.HTTP_FORBIDDEN:
        return "Forbidden";
      case HttpURLConnection.HTTP_NOT_FOUND:
        return "Not Found";
      case HttpURLConnection.HTTP_BAD_METHOD:
        return "Method Not Allowed";
      case HttpURLConnection.HTTP_GONE:
        return "Gone";
      case HttpURLConnection.HTTP_ENTITY_TOO_LARGE:
        return "Payload Too Large";
      default:
        return "Error";
    }
  }

  private static String randomHex(int count) {
    byte[] bytes = new byte[count];
    RANDOM.nextBytes(bytes);
    StringBuilder text = new StringBuilder();
    for (byte b : bytes) {
      text.append(String.format(Locale.ROOT, "%02x", b & 0xff));
    }
    return text.toString();
  }
}
