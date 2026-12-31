"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { useSnapshot } from "valtio";
import { proxySet } from "valtio/utils";
import { showAlertErrorApp, showAlert } from "#src/lib/alert";
import { decompressNumber } from "#src/lib/codec";
import { requestOtpResending } from "#src/lib/request";
import globalState from "#src/lib/state";
import { clearOldOtpStates, clearOtpStateList, getCurrentOtpState } from "#src/lib/state/otp";
import IconTick from "#src/icons/tick.svg";
import IconUserVerify from "#src/icons/user/verify.svg";
import otpAttributes from "#shared/otp.json";
import Button from "#src/ui/button";
import InputOtp from "#src/ui/input/otp";
import LinkButtonBack from "#src/ui/link/button/back";

export type AfterVerification = (res: Response) => Promise<void> | void;

export type RequestOtpVerification = (otp: string, email?: string) => Promise<Response | undefined>;

const ContextHrefBack = createContext("/u/enter");

function otpInputBlockCounter(prev: number): number {
  if (prev > 1) {
    return prev - 1;
  }

  const currentOtpState = getCurrentOtpState();

  if (currentOtpState) {
    currentOtpState.inputBlock = undefined;
  }

  return 0;
}

function ReactiveLinkButtonBack(): React.ReactNode {
  const hrefBack = useContext(ContextHrefBack);

  return (
    <LinkButtonBack className="pe-3.5" href={hrefBack}>
      Back
    </LinkButtonBack>
  );
}

interface FormOtpContentProps {
  submitting: boolean;
}

function FormOtpContent({ submitting }: FormOtpContentProps): React.ReactNode {
  const currentOtpState = getCurrentOtpState()!;
  const currentOtpStateReactive = useSnapshot(currentOtpState);
  const [otp, setOtp] = useState("");
  const [inputBlockRemainingSeconds, setInputBlockRemainingSeconds] = useState(0);

  const otpInputBlock = Boolean(currentOtpStateReactive.inputBlock);
  const otpValid = otp.length === otpAttributes.length ? !currentOtpStateReactive.invalidOtpList?.has(otp) : undefined;

  useEffect(() => {
    if (!currentOtpStateReactive.inputBlock) {
      return;
    }

    const remainingSeconds = currentOtpStateReactive.inputBlock - Math.trunc(Date.now() / 1000);

    if (remainingSeconds <= 0) {
      return;
    }

    queueMicrotask(() => {
      setInputBlockRemainingSeconds(remainingSeconds);
    })

    const interval = setInterval(() => {
      setInputBlockRemainingSeconds(otpInputBlockCounter);
    }, 1000);

    return () => {
      clearInterval(interval);
    };
  }, [currentOtpStateReactive.inputBlock]);

  useEffect(() => {
    queueMicrotask(() => {
      setOtp("");
    })
  }, [currentOtpStateReactive.expires]);

  function setOtpOnChange(event: React.ChangeEvent<HTMLInputElement>): void {
    setOtp(event.currentTarget.value.toLowerCase());
  }

  return (
    <>
      <div className="relative mbs-4 mbe-7">
        {otpInputBlock && (
          <p className="absolute inset-x-0 inset-bs-4 inset-be-0 z-1 bg-black text-center text-sm text-rose-400">
            You have been temporarily blocked<strong className="mbs-0.5 block text-3xl tabular-nums">{inputBlockRemainingSeconds}</strong>
          </p>
        )}
        <InputOtp disabled={otpInputBlock} name="otp" onChange={setOtpOnChange} required valid={otpValid} value={otp} />
      </div>
      <div className="flex flex-wrap justify-between gap-5">
        <ReactiveLinkButtonBack />
        <Button
          className="ps-3.5"
          disabled={submitting || otpInputBlock || !otpValid}
          title={submitting ? "Submitting" : otpValid === false ? "Invalid OTP Code" : undefined}
          type="submit"
        >
          Verify
          <IconUserVerify width="1.25em" />
        </Button>
      </div>
    </>
  );
}

interface ResendButtonProps {
  submitting: boolean;
  setSubmitting: (submitting: boolean) => void;
}

function ResendButton({ submitting, setSubmitting }: ResendButtonProps): React.ReactNode {
  async function resendOtpOnClick(): Promise<void> {
    const currentOtpState = getCurrentOtpState();

    if (!currentOtpState) {
      showAlertErrorApp();
      return;
    }

    /**
     * It disables submit button too.
     */
    setSubmitting(true);

    const res = await requestOtpResending(globalState.otpSwitchPending ? currentOtpState.email : undefined);

    /**
     * Enable submit button.
     */
    setSubmitting(false);

    if (!res) {
      return;
    }

    if (!res.ok) {
      showAlertErrorApp();
      return;
    }

    currentOtpState.expires = parseInt(await res.text(), 36);

    currentOtpState.invalidOtpList = undefined;
    globalState.otpSwitchPending = undefined;
    currentOtpState.resendBlock = undefined;
  }

  return (
    <button
      className="text-teal-500 transition-colors enabled:cursor-pointer enabled:hover:text-teal-400 enabled:active:text-teal-300 disabled:cursor-not-allowed disabled:text-teal-700"
      disabled={submitting}
      onClick={resendOtpOnClick}
      type="button"
    >
      Resend
    </button>
  );
}

interface ResendActionTextProps {
  submitting: boolean;
  setSubmitting: React.Dispatch<React.SetStateAction<boolean>>;
}

function ResendActionText({ submitting, setSubmitting }: ResendActionTextProps): React.ReactNode {
  const currentOtpState = useSnapshot(getCurrentOtpState()!);

  return currentOtpState.resendBlock ? (
    <>
      Didn&#39;t get the code? <ResendButton submitting={submitting} setSubmitting={setSubmitting} />
    </>
  ) : (
    <>
      Code successfully resent
      <IconTick className="ms-1.5 inline align-text-top text-emerald-400" width="1.25em" />
    </>
  );
}

interface ResendTextProps {
  submitting: boolean;
  setSubmitting: React.Dispatch<React.SetStateAction<boolean>>;
}

function ResendText({ submitting, setSubmitting }: ResendTextProps): React.ReactNode {
  const currentOtpState = getCurrentOtpState()!;
  const currentOtpStateReactive = useSnapshot(currentOtpState);
  const [resendBlockRemainingSeconds, setResendBlockRemainingSeconds] = useState(0);

  useEffect(() => {
    if (!currentOtpStateReactive.resendBlock) {
      return;
    }

    const remainingSeconds = currentOtpStateReactive.resendBlock - Math.trunc(Date.now() / 1000);

    if (remainingSeconds <= 0) {
      return;
    }

    queueMicrotask(() => {
      setResendBlockRemainingSeconds(remainingSeconds);
    });

    /**
     * `resendBlock` (unlike `inputBlock`) must not be deleted here, since it will be used to check if the user can resend the OTP.
     */
    const interval = setInterval(() => {
      setResendBlockRemainingSeconds(prev => {
        if (prev > 1) {
          return prev - 1;
        }

        clearInterval(interval);

        return 0;
      });
    }, 1000);

    return () => {
      clearInterval(interval);
    };
  }, [currentOtpStateReactive.resendBlock]);

  return resendBlockRemainingSeconds ? (
    <>
      Resend OTP in{" "}
      <strong className="inline-block text-center font-medium tabular-nums">
        {resendBlockRemainingSeconds.toString().padStart(2, "0")}
      </strong>{" "}
      seconds
    </>
  ) : (
    <ResendActionText submitting={submitting} setSubmitting={setSubmitting} />
  );
}

interface FormOtpProps {
  afterVerification: AfterVerification;
  requestOtpVerification: RequestOtpVerification;
}

function FormOtp({ afterVerification, requestOtpVerification }: FormOtpProps): React.ReactNode {
  const hrefBack = useContext(ContextHrefBack);
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const currentOtpState = getCurrentOtpState();

    if (!currentOtpState) {
      showAlertErrorApp();
      router.replace(hrefBack);
      return;
    }

    const timeout = setTimeout(
      () => {
        router.push(hrefBack);
        clearOldOtpStates();
        showAlert("The OTP has expired. Please try again.");
      },
      1000 * currentOtpState.expires - Date.now()
    );

    return () => {
      clearTimeout(timeout);
    };
  }, [hrefBack, router]);

  async function sendOtpToServer(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    const form = event.currentTarget;
    const otpInput = form.elements.namedItem("otp") as HTMLInputElement | null;
    const otp = otpInput?.value;

    if (otp?.length !== otpAttributes.length) {
      showAlertErrorApp();
      return;
    }

    const currentOtpState = getCurrentOtpState();

    if (!currentOtpState) {
      showAlertErrorApp();
      return;
    }

    setSubmitting(true);

    const res = await requestOtpVerification(otp, globalState.otpSwitchPending ? currentOtpState.email : undefined);

    if (!res) {
      clearOtpStateList();
      setSubmitting(false);
      return;
    }

    globalState.otpSwitchPending = undefined;

    if (!res.ok) {
      switch (res.status) {
        case 403: {
          currentOtpState.blocked = false;
          currentOtpState.invalidOtpList ??= proxySet<string>();
          currentOtpState.invalidOtpList.add(otp);
          const inputBlockCompressed = (await res.text())?.trim();
          if (inputBlockCompressed) {
            currentOtpState.inputBlock = decompressNumber(inputBlockCompressed);
            if (currentOtpState.resendBlock && currentOtpState.inputBlock > currentOtpState.resendBlock) {
              currentOtpState.resendBlock = currentOtpState.inputBlock;
            }
          }
          break;
        }
        case 404: {
          if (currentOtpState.blocked === false) {
            currentOtpState.blocked = true;
            showAlert("You have been blocked from verifying this email address. Wait a few minutes before trying again.");
            router.push(hrefBack);
            currentOtpState.inputBlock = undefined;
            currentOtpState.invalidOtpList = undefined;
            currentOtpState.resendBlock = undefined;
          } else {
            showAlertErrorApp();
          }
          break;
        }
      }
      setSubmitting(false);
      return;
    }

    await afterVerification(res);

    clearOtpStateList();
  }

  return (
    <form onSubmit={sendOtpToServer}>
      <FormOtpContent submitting={submitting} />
      <p className="mbs-7 mbe-0 text-zinc-300">
        <ResendText submitting={submitting} setSubmitting={setSubmitting} />
      </p>
      <p className="mbs-1 text-sm text-zinc-400">You can only resend once per email. Check your spam folder before resending.</p>
    </form>
  );
}

export interface UserEmailVerifyProps {
  afterVerification: AfterVerification;
  children?: React.ReactNode;
  requestOtpVerification: RequestOtpVerification;
}

export default function UserEmailVerify({ afterVerification, children, requestOtpVerification }: UserEmailVerifyProps): React.ReactNode {
  const pathname = usePathname();
  const router = useRouter();

  const email = getCurrentOtpState()?.email;
  const hrefBack = pathname.substring(0, pathname.length - 7) + "#email";

  useEffect(() => {
    if (!email) {
      router.replace(hrefBack);
    }
  }, [email, hrefBack, router]);

  /**
   * Prevent rendering the wrapped component.
   */
  return email ? (
    <>
      {children}
      <p className="text-zinc-300">
        Enter the verification code sent to:
        <strong className="block truncate font-medium text-emerald-400" title={email}>
          {email}
        </strong>
      </p>
      <ContextHrefBack.Provider value={hrefBack}>
        <FormOtp afterVerification={afterVerification} requestOtpVerification={requestOtpVerification} />
      </ContextHrefBack.Provider>
    </>
  ) : (
    <h2 className="my-5 text-2xl">Redirecting</h2>
  );
}
