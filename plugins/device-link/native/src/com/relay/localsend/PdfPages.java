package com.relay.localsend;

import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.pdf.PdfRenderer;
import android.os.ParcelFileDescriptor;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * Renders a received PDF to one page-sized PNG per page, the backgrounds of a new note (#143).
 * Android's own {@link PdfRenderer}, so no dependency. Every page is scaled to fit the page on
 * white and centred; a page of any size costs one bitmap of the page's size, reused. A failure
 * removes every PNG it wrote: the caller never gets a partial set.
 */
final class PdfPages {
  /** Why a PDF gives no pages; `code` is the text the module rejects with. */
  static final class Refused extends Exception {
    private static final long serialVersionUID = 1L;
    final String code;

    Refused(String code) {
      super(code);
      this.code = code;
    }
  }

  private PdfPages() {}

  static List<String> render(File pdf, File outDir, int width, int height, int maxPages)
      throws Refused, IOException {
    if (!outDir.isDirectory() && !outDir.mkdirs()) {
      throw new IOException("cannot make " + outDir.getName());
    }
    List<File> written = new ArrayList<>();
    boolean done = false;
    try {
      List<String> pages = renderAll(pdf, outDir, width, height, maxPages, written);
      done = true;
      return pages;
    } finally {
      if (!done) {
        for (File file : written) {
          file.delete();
        }
        outDir.delete();
      }
    }
  }

  /** The PDF's page count (#710); `BROKEN` when it cannot be opened or has no page. */
  static int count(File pdf) throws Refused, IOException {
    ParcelFileDescriptor descriptor = open(pdf);
    try {
      PdfRenderer renderer = renderer(descriptor);
      try {
        int count = renderer.getPageCount();
        if (count < 1) {
          throw new Refused("BROKEN");
        }
        return count;
      } finally {
        renderer.close();
      }
    } finally {
      descriptor.close();
    }
  }

  /**
   * Renders page `page` (from 1) to the PNG `png`, `width` x `height`, scaled to fit on white
   * (#710). `PAGE` when the page is past the last, `BROKEN` when the PDF cannot be read; a failure
   * leaves no PNG behind.
   */
  static String renderOne(File pdf, File png, int page, int width, int height)
      throws Refused, IOException {
    File dir = png.getParentFile();
    if (dir != null && !dir.isDirectory() && !dir.mkdirs()) {
      throw new IOException("cannot make " + dir.getName());
    }
    ParcelFileDescriptor descriptor = open(pdf);
    Bitmap bitmap = null;
    boolean done = false;
    try {
      PdfRenderer renderer = renderer(descriptor);
      try {
        if (page < 1 || page > renderer.getPageCount()) {
          throw new Refused("PAGE");
        }
        bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        drawPage(renderer, page - 1, bitmap, width, height);
        OutputStream out = new FileOutputStream(png);
        try {
          if (!bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)) {
            throw new IOException("cannot write page " + page);
          }
        } finally {
          out.close();
        }
        done = true;
        return png.getAbsolutePath();
      } finally {
        renderer.close();
      }
    } finally {
      if (bitmap != null) {
        bitmap.recycle();
      }
      descriptor.close();
      if (!done) {
        png.delete();
      }
    }
  }

  private static ParcelFileDescriptor open(File pdf) throws Refused {
    try {
      return ParcelFileDescriptor.open(pdf, ParcelFileDescriptor.MODE_READ_ONLY);
    } catch (IOException missing) {
      throw new Refused("BROKEN");
    }
  }

  private static PdfRenderer renderer(ParcelFileDescriptor descriptor) throws Refused, IOException {
    try {
      return new PdfRenderer(descriptor);
    } catch (IOException | SecurityException broken) {
      // A broken file, or one with a password.
      throw new Refused("BROKEN");
    }
  }

  private static List<String> renderAll(
      File pdf, File outDir, int width, int height, int maxPages, List<File> written)
      throws Refused, IOException {
    ParcelFileDescriptor descriptor = open(pdf);
    PdfRenderer renderer;
    try {
      renderer = renderer(descriptor);
    } catch (Refused broken) {
      descriptor.close();
      throw broken;
    }
    Bitmap bitmap = null;
    try {
      int count = renderer.getPageCount();
      if (count < 1) {
        throw new Refused("BROKEN");
      }
      if (count > maxPages) {
        throw new Refused("PAGES");
      }
      bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
      List<String> paths = new ArrayList<>();
      for (int index = 0; index < count; index++) {
        File png = new File(outDir, "page-" + (index + 1) + ".png");
        written.add(png);
        drawPage(renderer, index, bitmap, width, height);
        OutputStream out = new FileOutputStream(png);
        try {
          if (!bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)) {
            throw new IOException("cannot write page " + (index + 1));
          }
        } finally {
          out.close();
        }
        paths.add(png.getAbsolutePath());
      }
      return paths;
    } finally {
      if (bitmap != null) {
        bitmap.recycle();
      }
      renderer.close();
      descriptor.close();
    }
  }

  private static void drawPage(PdfRenderer renderer, int index, Bitmap bitmap, int width, int height)
      throws Refused {
    PdfRenderer.Page page;
    try {
      page = renderer.openPage(index);
    } catch (RuntimeException broken) {
      throw new Refused("BROKEN");
    }
    try {
      float scale = Math.min((float) width / page.getWidth(), (float) height / page.getHeight());
      Matrix matrix = new Matrix();
      matrix.postScale(scale, scale);
      matrix.postTranslate(
          (width - page.getWidth() * scale) / 2f, (height - page.getHeight() * scale) / 2f);
      bitmap.eraseColor(Color.WHITE);
      page.render(bitmap, null, matrix, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
    } finally {
      page.close();
    }
  }
}
