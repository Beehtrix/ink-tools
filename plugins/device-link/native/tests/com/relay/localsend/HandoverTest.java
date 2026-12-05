package com.relay.localsend;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.PrintStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.Charset;
import java.util.Collections;
import java.util.Map;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

/**
 * Plain JVM test, no framework: run by `npm run test:native` (#714). A loopback client asks the
 * {@link Handover} page as a phone would: the page, a wrong path, a body too large, an empty token,
 * the one token, a second send, the window's end, and nothing printed with the token or the path.
 */
public final class HandoverTest {
  private static final Charset UTF_8 = Charset.forName("UTF-8");
  private static final Map<String, String> FORM =
      Collections.singletonMap("Content-Type", "application/x-www-form-urlencoded");
  private static final String PAGE = "<!doctype html><title>Send</title><form method=post>";
  private static final String DONE = "<!doctype html><title>Sent</title>";
  private static final String TOKEN = "0123456789abcdef0123456789abcdef01234567";
  private static final long WINDOW_MS = 60000;
  private static final long SHORT_WINDOW_MS = 300;
  private static final long WAIT_MS = 5000;

  public static void main(String[] args) throws Exception {
    PrintStream out = System.out;
    PrintStream err = System.err;
    ByteArrayOutputStream printed = new ByteArrayOutputStream();
    PrintStream capture = new PrintStream(printed, true, "UTF-8");
    String path;
    try {
      System.setOut(capture);
      System.setErr(capture);
      path = oneToken();
      window();
      forms();
    } finally {
      System.setOut(out);
      System.setErr(err);
    }
    String text = new String(printed.toByteArray(), UTF_8);
    check(!text.contains(TOKEN) && !text.contains(path), "nothing printed names the token or the path");
    System.out.println("HandoverTest ok");
  }

  /** The whole exchange; returns the page's path, for the log check. */
  private static String oneToken() throws Exception {
    final LinkedBlockingQueue<String> tokens = new LinkedBlockingQueue<>();
    final LinkedBlockingQueue<Boolean> ends = new LinkedBlockingQueue<>();
    Handover handover = start(tokens, ends, WINDOW_MS);
    try {
      String url = handover.url("127.0.0.1");
      String path = URI.create(url).getRawPath();
      check(path.length() == 1 + 2 * Handover.PATH_BYTES, "the path holds 128 random bits");
      check(url.startsWith("http://127.0.0.1:" + handover.port() + "/"), "the URL names the host and port");

      Answer page = get(handover, path);
      check(page.status == 200 && page.body.equals(PAGE), "GET of the path serves the page");
      check(page.head.contains("Cache-Control: no-store"), "the page is never cached");
      check(get(handover, "/" + new String(new char[2 * Handover.PATH_BYTES]).replace('\0', '0')).status == 404, "a wrong path is 404");
      check(post(handover, "/", "token=" + TOKEN).status == 404, "a POST to another path is 404");

      StringBuilder large = new StringBuilder("token=");
      while (large.length() <= Handover.MAX_BODY_BYTES) {
        large.append('a');
      }
      check(post(handover, path, large.toString()).status == 413, "a body over 4 KB is 413");
      Answer empty = post(handover, path, "token=%20%0D%0A");
      check(empty.status == 400 && empty.body.equals(PAGE), "an empty token is 400 with the page again");
      check(tokens.isEmpty(), "no token went on before the real one");

      Answer sent = post(handover, path, "token=%20" + TOKEN + "%0D%0A");
      check(sent.status == 200 && sent.body.equals(DONE), "the token is 200 with the done page");
      check(TOKEN.equals(tokens.poll(WAIT_MS, TimeUnit.MILLISECONDS)), "the sink gets the token, trimmed");
      check(post(handover, path, "token=other").status == 410, "a second POST is 410");
      check(get(handover, path).status == 410, "the page is gone once a token was taken");
      check(tokens.isEmpty(), "the second POST reached no sink");
      check(ends.isEmpty(), "the window has not closed");
      return path;
    } finally {
      handover.close();
    }
  }

  /** The window closes the listener and tells the sink once. */
  private static void window() throws Exception {
    LinkedBlockingQueue<String> tokens = new LinkedBlockingQueue<>();
    LinkedBlockingQueue<Boolean> ends = new LinkedBlockingQueue<>();
    Handover handover = start(tokens, ends, SHORT_WINDOW_MS);
    int port = handover.port();
    check(Boolean.TRUE.equals(ends.poll(WAIT_MS, TimeUnit.MILLISECONDS)), "the window's end reaches the sink");
    boolean refused = false;
    try (Socket socket = new Socket()) {
      socket.connect(new InetSocketAddress(InetAddress.getLoopbackAddress(), port), (int) WAIT_MS);
    } catch (java.io.IOException closed) {
      refused = true;
    }
    check(refused, "after the window the URL answers nothing");
    check(tokens.isEmpty(), "no token came");
  }

  private static void forms() {
    check(Handover.tokenOf("a=1&token=x%2By&b=2").equals("x+y"), "the token field is URL-decoded");
    check(Handover.tokenOf("other=1").isEmpty(), "a form without the field has no token");
    check(Handover.tokenOf("token=%zz").isEmpty(), "a malformed escape has no token");
  }

  private static Handover start(
      final LinkedBlockingQueue<String> tokens, final LinkedBlockingQueue<Boolean> ends, long windowMs)
      throws Exception {
    return new Handover(
        Handover.plainSocket(InetAddress.getLoopbackAddress(), 0),
        PAGE,
        DONE,
        new Handover.Sink() {
          @Override
          public void token(String token) {
            tokens.add(token);
          }

          @Override
          public void expired() {
            ends.add(Boolean.TRUE);
          }
        },
        windowMs);
  }

  private static Answer post(Handover handover, String path, String form) throws Exception {
    PinnedClient.Response response =
        PlainHttp.post(
            URI.create("http://127.0.0.1:" + handover.port() + path),
            FORM,
            form.getBytes(UTF_8),
            null,
            (int) WAIT_MS,
            (int) WAIT_MS);
    return new Answer(response.status, "", response.body);
  }

  private static Answer get(Handover handover, String path) throws Exception {
    try (Socket socket = new Socket()) {
      socket.connect(new InetSocketAddress(InetAddress.getLoopbackAddress(), handover.port()), (int) WAIT_MS);
      socket.setSoTimeout((int) WAIT_MS);
      OutputStream out = socket.getOutputStream();
      out.write(("GET " + path + " HTTP/1.1\r\nHost: tablet\r\nConnection: close\r\n\r\n").getBytes(UTF_8));
      out.flush();
      InputStream in = socket.getInputStream();
      ByteArrayOutputStream all = new ByteArrayOutputStream();
      byte[] buffer = new byte[4096];
      for (int read = in.read(buffer); read != -1; read = in.read(buffer)) {
        all.write(buffer, 0, read);
      }
      String text = new String(all.toByteArray(), UTF_8);
      int split = text.indexOf("\r\n\r\n");
      String head = text.substring(0, split);
      return new Answer(Integer.parseInt(head.split(" ")[1]), head, text.substring(split + 4));
    }
  }

  private static final class Answer {
    final int status;
    final String head;
    final String body;

    Answer(int status, String head, String body) {
      this.status = status;
      this.head = head;
      this.body = body;
    }
  }

  private static void check(boolean ok, String what) {
    if (!ok) {
      throw new AssertionError(what);
    }
  }
}
