package com.inktools.registry;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

/** The registry of Supernote internals this app reads. Written by scripts/registry.py from registry/ (#294); never edit it by hand. */
public final class Registry {
  public static final String VERSION = "2026.11.25";

  /** One registry item: docs/architecture.md › Layer rules gives the levels. */
  public static final class Item {
    public final String id;
    public final int level;
    public final String impact;
    public final String owner;
    /** The probe's name; null when the item is unprobed. */
    public final String probe;
    /** Why no safe probe exists yet; null when the item has a probe. */
    public final String unprobed;
    public final String active;
    /** The kill switch: why the module is off and until when it is reviewed; null when it is on (#293). */
    public final String off;

    Item(String id, int level, String impact, String owner, String probe, String unprobed, String active, String off) {
      this.id = id;
      this.level = level;
      this.impact = impact;
      this.owner = owner;
      this.probe = probe;
      this.unprobed = unprobed;
      this.active = active;
      this.off = off;
    }
  }

  /** The items this app reads. */
  public static final List<Item> ITEMS = Collections.unmodifiableList(Arrays.asList(
      new Item("plugin-api.floating-insert", 5, "user", "device-link", null, "needs a picture insert on a note page", "device-link src/receive/receive.ts", null),
      new Item("pluginhost.file-sandbox", 5, "user", "picture-search", null, "#293 adds a write and delete of a test file in each allowed folder", "picture-search native SafePaths.java", null),
      new Item("system.screen", 1, "user", "sn-adapter", "inkctl status", null, "sn-adapter registry.generated.ts", null)));

  /** PluginHost's file rules: a plugin writes only in its private folder and the shared MyStyle folder; picture-search's module allows only the plugin's own folders; the built-in Sticker plugin keeps its library in its own private folder, and its Import lists sticker collections, ZIP files with the stickerCollectionExtension that hold .sticker files, from stickerCollectionFolder; a sticker path in one of the stickerImportFolders is moved to the plugin's own folder (pluginhost.file-sandbox). */
  public static final class PluginhostFileSandbox {
    public static final String SHARED_ROOT = "/storage/emulated/0";
    public static final String SHARED_FOLDER = "MyStyle";
    public static final String EXPORT_FOLDER = "EXPORT";
    public static final String HIDDEN_FOLDER = ".data/plugin";
    public static final List<String> PRIVATE_HOMES = Collections.unmodifiableList(Arrays.asList("/data/data/com.ratta.supernote.pluginhost/files/plugins", "/data/user/0/com.ratta.supernote.pluginhost/files/plugins"));
    public static final String STICKER_COLLECTION_EXTENSION = "snstk";
    public static final String STICKER_COLLECTION_FOLDER = "EXPORT";
    public static final List<String> STICKER_IMPORT_FOLDERS = Collections.unmodifiableList(Arrays.asList("Document", "EXPORT", "MyStyle", "Note", "SCREENSHOT", "INBOX"));

    private PluginhostFileSandbox() {}
  }

  /** The Manta's screen: page size in pixels and pixels per inch (system.screen). */
  public static final class SystemScreen {
    public static final int PAGE_WIDTH = 1920;
    public static final int PAGE_HEIGHT = 2560;
    public static final int PIXELS_PER_INCH = 299;

    private SystemScreen() {}
  }

  private Registry() {}
}
