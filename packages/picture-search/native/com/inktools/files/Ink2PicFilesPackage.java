package com.inktools.files;

import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import java.util.List;

/**
 * The file and image modules a plugin's package lists in PluginConfig.json `reactPackages`, where
 * PluginHost finds native modules: plugin-files' {@link FilesPackage} with the image module, for a
 * plugin that inserts pictures (#623). Each plugin subclasses it with a no-argument constructor,
 * the one PluginHost calls, giving its own two module names, so two plugins in one host never
 * register one name twice (#142), and its own folders, the only ones the modules touch (#302).
 */
public abstract class Ink2PicFilesPackage extends FilesPackage {
  private final String imageModule;

  protected Ink2PicFilesPackage(String filesModule, String imageModule, SafePaths.Roots roots) {
    super(filesModule, roots);
    this.imageModule = imageModule;
  }

  @Override
  public List<NativeModule> createNativeModules(ReactApplicationContext context) {
    List<NativeModule> modules = super.createNativeModules(context);
    modules.add(new Ink2PicImageModule(context, imageModule, roots()));
    return modules;
  }
}
