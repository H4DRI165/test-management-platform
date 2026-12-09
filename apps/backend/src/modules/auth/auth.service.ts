import { Prisma } from '@prisma/client';
import type { LoginInput, RegisterInput } from '@tmp/shared';
import { env } from '../../config/env';
import { AppError } from '../../lib/errors';
import { hashPassword, verifyPassword } from '../../lib/password';
import { prisma } from '../../lib/prisma';
import {
  issueRefreshToken,
  revokeRefreshTokenFamily,
  rotateRefreshToken,
  signAccessToken,
  type IssuedRefreshToken,
} from '../../lib/tokens';

export const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  systemRole: true,
  createdAt: true,
} as const;

export type PublicUser = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;

export type AuthSession = {
  user: PublicUser;
  accessToken: string;
  refreshToken: IssuedRefreshToken;
};

function invalidCredentials(): AppError {
  return new AppError('INVALID_CREDENTIALS', 401, 'Invalid email or password');
}

export async function register(input: RegisterInput): Promise<PublicUser> {
  if (!env.ALLOW_REGISTRATION) {
    throw new AppError('REGISTRATION_DISABLED', 403, 'Registration is disabled');
  }

  const passwordHash = await hashPassword(input.password);
  try {
    return await prisma.user.create({
      data: { email: input.email, name: input.name, passwordHash },
      select: publicUserSelect,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError('EMAIL_TAKEN', 409, 'Email is already registered');
    }
    throw error;
  }
}

export async function login(input: LoginInput): Promise<AuthSession> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { ...publicUserSelect, passwordHash: true, isActive: true },
  });

  // Always verify (dummy hash when the user is unknown) so timing does not leak.
  const passwordOk = await verifyPassword(user?.passwordHash, input.password);
  if (!user || !passwordOk || !user.isActive) throw invalidCredentials();

  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken(user),
    issueRefreshToken(user.id),
  ]);

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      systemRole: user.systemRole,
      createdAt: user.createdAt,
    },
    accessToken,
    refreshToken,
  };
}

export async function refresh(rawToken: string): Promise<AuthSession> {
  const rotated = await rotateRefreshToken(rawToken);

  const user = await prisma.user.findUnique({
    where: { id: rotated.user.id },
    select: publicUserSelect,
  });
  if (!user) throw new AppError('INVALID_REFRESH_TOKEN', 401, 'Invalid refresh token');

  const accessToken = await signAccessToken(user);
  return { user, accessToken, refreshToken: rotated };
}

export async function logout(rawToken: string | null): Promise<void> {
  if (rawToken) await revokeRefreshTokenFamily(rawToken);
}
