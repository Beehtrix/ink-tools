package com.martonpaulo.inktools.bridge;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/**
 * The callback binder's answer to each transaction code, which Bridge's onTransact carries out
 * (#731): the result code inkctl reads, and the codes it refuses.
 */
public final class CallbacksTest {
  public static void main(String[] args) {
    // The binder constants equal android.os.IBinder's.
    check(Callbacks.INTERFACE_TRANSACTION == 0x5F4E5446, "INTERFACE_TRANSACTION is '_NTF'");
    check(Callbacks.FIRST_CALL_TRANSACTION == 1 && Callbacks.LAST_CALL_TRANSACTION == 0x00FFFFFF, "the call range is IBinder's");
    // The result codes inkctl reads (BRIDGE_RESULTS); a change here breaks inkctl.
    check(Outcome.OK == 1 && Outcome.FAILED == 2 && Outcome.USAGE == 3 && Outcome.UNREACHABLE == 4 && Outcome.TIMEOUT == 5,
        "the result codes stay the ones inkctl reads");

    Map<String, Integer> named = new HashMap<>();
    named.put("onInstallSuccess", 1);
    named.put("onInstallFailed", 2);

    Callbacks.Answer iface = Callbacks.answer(named, Callbacks.INTERFACE_TRANSACTION);
    check(iface.kind == Callbacks.Answer.Kind.INTERFACE, "the interface query writes the descriptor");

    for (int code : new int[] {0, -1, Callbacks.LAST_CALL_TRANSACTION + 1, 0x5F504E47}) {
      Callbacks.Answer refused = Callbacks.answer(named, code);
      check(refused.kind == Callbacks.Answer.Kind.REFUSED && refused.result == 0, "code " + code + " is refused, not recorded");
    }

    Callbacks.Answer success = Callbacks.answer(named, 1);
    check(success.kind == Callbacks.Answer.Kind.CALL && success.result == Outcome.OK, "onInstallSuccess records OK");
    check("onInstallSuccess".equals(success.method) && "onInstallSuccess".equals(success.label), "a named call keeps its method");

    Callbacks.Answer failure = Callbacks.answer(named, 2);
    check(failure.kind == Callbacks.Answer.Kind.CALL && failure.result == Outcome.FAILED, "onInstallFailed records FAILED");

    Callbacks.Answer unknown = Callbacks.answer(named, 7);
    check(unknown.kind == Callbacks.Answer.Kind.CALL && unknown.result == Outcome.FAILED, "an unnamed code 7 is a failure");
    check(unknown.method == null && "code 7".equals(unknown.label), "an unnamed code reads no arguments and says its number");

    Map<String, Integer> none = Collections.emptyMap();
    check(Callbacks.answer(none, 1).result == Outcome.OK, "without names, code 1 is the declared success");
    check(Callbacks.answer(none, 2).result == Outcome.FAILED, "without names, code 2 is a failure");
    check(Callbacks.answer(none, Callbacks.LAST_CALL_TRANSACTION).kind == Callbacks.Answer.Kind.CALL, "the last call code is a call");
    System.out.println("CallbacksTest ok");
  }

  static void check(boolean condition, String what) {
    if (!condition) {
      throw new AssertionError(what);
    }
  }
}
