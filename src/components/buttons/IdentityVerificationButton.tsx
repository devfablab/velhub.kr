'use client';

import { useState } from 'react';
import PortOne from '@portone/browser-sdk/v2';
import FormErrorDialog from '@/components/FormErrorDialog';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import DevIdentityBypassModal from '@/components/modals/DevIdentityBypassModal';
import IdentityAgreement from '@/components/modals/IdentityAgreement';
import ProfileLinkOfferDialog, { type ProfileLinkOffer } from '@/components/modals/ProfileLinkOfferDialog';
import PopupMessage from '@/components/PopupMessage';

type IdentityVerificationRequest = {
  storeId: string;
  channelKey: string;
  identityVerificationId: string;
};

type IdentityVerificationSuccessResponse = {
  name: string;
  birth_date: string;
  gender: string;
};

type Props = {
  onVerified?: (identity: IdentityVerificationSuccessResponse) => void;
  className?: string;
  children?: React.ReactNode;
};

function getMessage(error: unknown) {
  return error instanceof Error ? error.message : '요청 처리에 실패했습니다.';
}

function getErrorTitle(error: unknown) {
  return typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof error.status === 'number' &&
    error.status < 500
    ? '본인인증'
    : null;
}

function getLinkOffer(error: unknown) {
  if (typeof error !== 'object' || error === null || !('data' in error)) return null;

  const data = (error as { data?: unknown }).data;

  if (typeof data !== 'object' || data === null || !('linkOffer' in data)) return null;

  return (data as { linkOffer: ProfileLinkOffer }).linkOffer;
}

function isMessageResponse(value: unknown): value is { message: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'message' in value &&
    typeof (value as { message?: unknown }).message === 'string'
  );
}

async function sendJson<T>(url: string, body?: unknown) {
  const response = await fetch(url, {
    method: 'POST',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    credentials: 'include',
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await response.json().catch(() => null)) as T | { message?: string } | null;

  if (!response.ok) {
    const error = new Error(isMessageResponse(data) ? data.message : '요청 처리에 실패했습니다.');
    Object.assign(error, { status: response.status, data });
    throw error;
  }

  return data as T;
}

export default function IdentityVerificationButton({
  onVerified,
  className = 'button small submit',
  children = '본인인증',
}: Props) {
  const [agreementOpen, setAgreementOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [message, setMessage] = useState('');
  const [messageKind, setMessageKind] = useState<'info' | 'error'>('info');
  const [errorTitle, setErrorTitle] = useState<string | null>(null);
  const [bypassModalOpen, setBypassModalOpen] = useState(false);
  const [pendingRequest, setPendingRequest] = useState<IdentityVerificationRequest | null>(null);
  const [linkOffer, setLinkOffer] = useState<ProfileLinkOffer | null>(null);

  const showError = (error: unknown) => {
    const offer = getLinkOffer(error);

    if (offer) {
      setAgreementOpen(false);
      setLinkOffer(offer);
      return;
    }

    setMessageKind('error');
    setErrorTitle(getErrorTitle(error));
    setMessage(getMessage(error));
  };

  const handleVerify = async () => {
    if (isProcessing) return;
    setIsProcessing(true);

    try {
      const request = await sendJson<IdentityVerificationRequest>('/api/identity/portone/start');
      if (process.env.NEXT_PUBLIC_APP_ENV === 'test') {
        setPendingRequest(request);
        setBypassModalOpen(true);
      } else {
        await executePortOne(request);
      }
    } catch (error) {
      showError(error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBypassConfirm = async (bypass: boolean, mockTxId?: string) => {
    setBypassModalOpen(false);
    if (!pendingRequest) return;

    setIsProcessing(true);
    try {
      if (bypass && mockTxId) {
        const identity = await sendJson<IdentityVerificationSuccessResponse>('/api/identity/portone/success', {
          identityVerificationId: pendingRequest.identityVerificationId,
          mockTxId,
        });
        setAgreementOpen(false);
        setMessageKind('info');
        setMessage('본인인증이 완료되었습니다.');
        if (onVerified) {
          onVerified(identity);
        } else {
          window.location.reload();
        }
      } else {
        await executePortOne(pendingRequest);
      }
    } catch (error) {
      showError(error);
    } finally {
      setIsProcessing(false);
      setPendingRequest(null);
    }
  };

  const executePortOne = async (request: IdentityVerificationRequest) => {
    const result = await PortOne.requestIdentityVerification(request);
    const identityVerificationId = result?.identityVerificationId ?? request.identityVerificationId;

    if (!identityVerificationId || result?.code) {
      await sendJson('/api/identity/portone/fail', {
        identityVerificationId: request.identityVerificationId,
        code: result?.code,
        message: result?.message,
      });
      throw new Error(result?.message || '본인인증이 완료되지 않았습니다.');
    }

    const identity = await sendJson<IdentityVerificationSuccessResponse>('/api/identity/portone/success', {
      identityVerificationId,
    });
    setAgreementOpen(false);
    setMessageKind('info');
    setMessage('본인인증이 완료되었습니다.');

    if (onVerified) {
      onVerified(identity);
    } else {
      window.location.reload();
    }
  };

  const handleAgreementConfirm = async () => {
    try {
      await sendJson('/api/identity/agreement', { type: 'identity' });
      await handleVerify();
    } catch (error) {
      showError(error);
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={() => setAgreementOpen(true)} disabled={isProcessing}>
        {isProcessing ? <LoadingIndicator size={20} /> : null}
        {isProcessing ? '처리 중' : children}
      </button>
      <IdentityAgreement
        type="identity"
        open={agreementOpen}
        onClose={() => setAgreementOpen(false)}
        onConfirm={() => void handleAgreementConfirm()}
      />
      <ProfileLinkOfferDialog
        offer={linkOffer}
        onClose={() => setLinkOffer(null)}
        onLinked={() => window.location.reload()}
        onRetry={() => {
          setLinkOffer(null);
          void handleVerify();
        }}
      />
      <DevIdentityBypassModal
        open={bypassModalOpen}
        onClose={() => {
          setBypassModalOpen(false);
          setIsProcessing(false);
        }}
        onConfirm={(bypass, mockTxId) => void handleBypassConfirm(bypass, mockTxId)}
      />
      {messageKind === 'error' ? (
        <FormErrorDialog
          open={Boolean(message)}
          title={errorTitle}
          messages={message ? [message] : []}
          onClose={() => setMessage('')}
        />
      ) : (
        <PopupMessage open={Boolean(message)} message={message} kind="info" onClose={() => setMessage('')} />
      )}
    </>
  );
}
