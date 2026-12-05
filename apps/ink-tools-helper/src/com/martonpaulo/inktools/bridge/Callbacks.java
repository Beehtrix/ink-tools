package com.martonpaulo.inktools.bridge;

import java.util.Locale;
import java.util.Map;

/**
 * Which callback transaction means success (#215), and how the callback binder answers each
 * transaction code (#731). The method names come from the callback interface's generated Stub
 * ({@code TRANSACTION_onSuccess = 1}); without them, the order AIDL gives the methods #215 lists,
 * onSuccess then onFailed, decides. No Android import: {@code Bridge}'s callback binder only
 * carries out the {@link Answer}.
 */
public final class Callbacks {
  public static final int DECLARED_SUCCESS = 1;
  /** {@code IBinder.INTERFACE_TRANSACTION}, {@code '_NTF'}; fixed since Android 1. */
  public static final int INTERFACE_TRANSACTION = ('_' << 24) | ('N' << 16) | ('T' << 8) | 'F';
  /** {@code IBinder.FIRST_CALL_TRANSACTION} and {@code LAST_CALL_TRANSACTION}. */
  public static final int FIRST_CALL_TRANSACTION = 0x00000001;
  public static final int LAST_CALL_TRANSACTION = 0x00ffffff;

  private Callbacks() {}

  /** What the callback binder does with one transaction code. */
  public static final class Answer {
    public enum Kind {
      /** Write the descriptor and answer true. */
      INTERFACE,
      /** Not a call of this interface: answer false, read nothing. */
      REFUSED,
      /** A callback: read the arguments of {@link #method}, record {@link #result}. */
      CALL
    }

    public final Kind kind;
    /** The method's name, or null when the Stub names none for the code. */
    public final String method;
    /** {@link Outcome#OK} or {@link Outcome#FAILED} for a CALL; 0 otherwise. */
    public final int result;
    /** The method's name, or {@code code N} when unknown. */
    public final String label;

    private Answer(Kind kind, String method, int result, String label) {
      this.kind = kind;
      this.method = method;
      this.result = result;
      this.label = label;
    }
  }

  /** The answer to transaction {@code code}, given the Stub's TRANSACTION_ constants. */
  public static Answer answer(Map<String, Integer> transactions, int code) {
    if (code == INTERFACE_TRANSACTION) {
      return new Answer(Answer.Kind.INTERFACE, null, 0, "");
    }
    if (code < FIRST_CALL_TRANSACTION || code > LAST_CALL_TRANSACTION) {
      return new Answer(Answer.Kind.REFUSED, null, 0, "code " + code);
    }
    String method = method(transactions, code);
    int result = succeeded(method, code) ? Outcome.OK : Outcome.FAILED;
    return new Answer(Answer.Kind.CALL, method, result, method == null ? "code " + code : method);
  }

  /** The method's name for a code, from the Stub's TRANSACTION_ constants; null when unknown. */
  public static String method(Map<String, Integer> transactions, int code) {
    for (Map.Entry<String, Integer> entry : transactions.entrySet()) {
      if (entry.getValue() == code) {
        return entry.getKey();
      }
    }
    return null;
  }

  /** True for a success method, such as onSuccess or onInstallSuccess. */
  public static boolean succeeded(String method, int code) {
    if (method == null) {
      return code == DECLARED_SUCCESS;
    }
    String lowered = method.toLowerCase(Locale.ROOT);
    return lowered.contains("success") && !lowered.contains("fail");
  }
}
