package com.inktools.languages;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableArray;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * The platform's language facts for a plugin's JavaScript (#500), over {@link IcuPlatform}: the
 * tablet's JavaScript engine lacks those Intl parts. {@code names}, every registry language's own
 * name, is a constant read once at load, so a screen reads a name with no call while it draws;
 * {@code iso3}, {@code plural} and {@code list} are promise methods. The TypeScript port is
 * {@code src/official/languageFacts.ts}.
 *
 * <p>Each plugin registers it under its own name ({@code LassoActionsLanguages},
 * {@code PuzzlesLanguages}), since the plugins share one host process and never register one module
 * name twice (#142), as {@code BackKeyModule} is.
 */
public final class LanguagesModule extends ReactContextBaseJavaModule {
  private final String moduleName;
  private final LanguageFacts facts = new LanguageFacts(new IcuPlatform());

  public LanguagesModule(ReactApplicationContext context, String name) {
    super(context);
    moduleName = name;
  }

  @Override
  public String getName() { return moduleName; }

  @Override
  public Map<String, Object> getConstants() {
    Map<String, Object> constants = new HashMap<>();
    constants.put("names", new HashMap<String, Object>(facts.names()));
    return constants;
  }

  /** Rejects BAD_LANGUAGE for a tag outside the registry, IO for a platform failure. */
  private static void answer(Promise promise, java.util.concurrent.Callable<String> call) {
    try {
      promise.resolve(call.call());
    } catch (IllegalArgumentException error) {
      promise.reject("BAD_LANGUAGE", error.getMessage());
    } catch (Exception error) {
      promise.reject("IO", error.getClass().getName() + ": " + error.getMessage());
    }
  }

  @ReactMethod
  public void iso3(String tag, Promise promise) {
    answer(promise, () -> facts.iso3(tag));
  }

  @ReactMethod
  public void plural(String tag, double count, Promise promise) {
    answer(promise, () -> facts.plural(tag, count));
  }

  @ReactMethod
  public void list(String tag, ReadableArray items, Promise promise) {
    answer(promise, () -> {
      List<String> texts = new ArrayList<>();
      for (int i = 0; i < items.size(); i++) {
        texts.add(items.getString(i));
      }
      return facts.list(tag, texts);
    });
  }
}
