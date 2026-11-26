import { auth } from './firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

/**
 * Wraps Firestore permission or operational errors with structured auth and path context.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const message = error instanceof Error ? error.message : String(error);

  // Only emit structured JSON wrapper for Firestore permission / backend failures;
  // rethrow clean business-rule validation errors directly when appropriate.
  const isPermissionOrFirestore =
    message.toLowerCase().includes('permission') ||
    message.toLowerCase().includes('insufficient') ||
    message.toLowerCase().includes('firestore') ||
    message.toLowerCase().includes('quota');

  if (isPermissionOrFirestore) {
    const errInfo: FirestoreErrorInfo = {
      error: message,
      authInfo: {
        userId: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        emailVerified: auth.currentUser?.emailVerified,
        isAnonymous: auth.currentUser?.isAnonymous,
        tenantId: auth.currentUser?.tenantId,
        providerInfo:
          auth.currentUser?.providerData?.map((provider) => ({
            providerId: provider.providerId,
            email: provider.email,
          })) || [],
      },
      operationType,
      path,
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    throw new Error(JSON.stringify(errInfo));
  }

  throw error instanceof Error ? error : new Error(message);
}

/**
 * Extracts a human-readable message from either a structured FirestoreErrorInfo JSON error
 * or a standard Error object for clean toast/banner presentation.
 */
export function getReadableErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.toLowerCase().includes('quota exceeded')) {
        return 'Firestore free-tier daily quota exceeded. Quota resets tomorrow.';
      }
      if (parsed.error.toLowerCase().includes('permission')) {
        return 'Permission denied for this operation. Please verify your role or sign in again.';
      }
      return parsed.error;
    }
  } catch {
    // Plain string error
  }
  return raw;
}
