package com.inktools.files;

import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.uimanager.ViewManager;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * The file module a plugin's package lists in PluginConfig.json `reactPackages`, where PluginHost
 * finds native modules, for a plugin with no pictures (#623). Each plugin subclasses it with a
 * no-argument constructor, the one PluginHost calls, giving its own module name, so two plugins in
 * one host never register one name twice (#142), and its own folders, the only ones the module
 * touches (#302). picture-search's {@code Ink2PicFilesPackage} adds the image module.
 */
public abstract class FilesPackage implements ReactPackage {
  private final String filesModule;
  private final SafePaths.Roots roots;

  protected FilesPackage(String filesModule, SafePaths.Roots roots) {
    this.filesModule = filesModule;
    this.roots = roots;
  }

  /** The plugin's folders, for a module of its own that reads or writes files. */
  protected SafePaths.Roots roots() {
    return roots;
  }

  @Override
  public List<NativeModule> createNativeModules(ReactApplicationContext context) {
    List<NativeModule> modules = new ArrayList<>();
    modules.add(new Ink2PicFilesModule(context, filesModule, roots));
    return modules;
  }

  @Override
  public List<ViewManager> createViewManagers(ReactApplicationContext context) {
    return Collections.emptyList();
  }
}
