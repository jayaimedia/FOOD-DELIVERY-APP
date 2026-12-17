import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { randomBytes, randomInt } from 'crypto';
import { FastifyInstance } from 'fastify';

type UserRole = 'CUSTOMER' | 'MERCHANT' | 'DRIVER' | 'ADMIN';
type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'dev-secret-change-in-production');
const ACCESS_TOKEN_EXPIRY = process.env.JWT_ACCESS_TOKEN_EXPIRY || '15m';
const REFRESH_TOKEN_EXPIRY = process.env.JWT_REFRESH_TOKEN_EXPIRY || '7d';

export interface TokenPayload {
  id: string;
  email: string;
  role: UserRole;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export class AuthService {
  constructor(private fastify: FastifyInstance) {}

  async generateTokens(user: { id: string; email: string; role: UserRole }): Promise<AuthTokens> {
    const accessToken = await new SignJWT({ ...user })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(ACCESS_TOKEN_EXPIRY)
      .sign(JWT_SECRET);

    const refreshToken = randomBytes(64).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await this.fastify.prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: user.id,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: 15 * 60, // 15 minutes in seconds
    };
  }

  async verifyAccessToken(token: string): Promise<TokenPayload | null> {
    try {
      const { payload } = await jwtVerify(token, JWT_SECRET);
      return payload as unknown as TokenPayload;
    } catch {
      return null;
    }
  }

  async verifyRefreshToken(token: string): Promise<{ userId: string } | null> {
    const stored = await this.fastify.prisma.refreshToken.findUnique({
      where: { token },
      include: { user: true },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      return null;
    }

    return { userId: stored.userId };
  }

  async revokeRefreshToken(token: string): Promise<void> {
    await this.fastify.prisma.refreshToken.update({
      where: { token },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllUserTokens(userId: string): Promise<void> {
    await this.fastify.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async register(data: {
    email: string;
    phone?: string;
    password: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    dateOfBirth?: Date | string;
    gender?: string;
  }) {
    // Check if user exists
    const existingEmail = await this.fastify.prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existingEmail) {
      throw new Error('EMAIL_ALREADY_EXISTS');
    }

    if (data.phone) {
      const existingPhone = await this.fastify.prisma.user.findUnique({
        where: { phone: data.phone },
      });
      if (existingPhone) {
        throw new Error('PHONE_ALREADY_EXISTS');
      }
    }

    // Hash password
    const passwordHash = await bcrypt.hash(data.password, 12);

    // Create user
    const user = await this.fastify.prisma.user.create({
      data: {
        email: data.email,
        phone: data.phone,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        role: data.role,
        dateOfBirth: data.dateOfBirth,
        gender: data.gender,
        status: 'PENDING_VERIFICATION' as UserStatus,
      },
    });

    // Create cart for customer
    if (data.role === 'CUSTOMER') {
      await this.fastify.prisma.cart.create({
        data: { userId: user.id },
      });

      // Create loyalty account
      await this.fastify.prisma.loyaltyAccount.create({
        data: { userId: user.id },
      });
    }

    // Send verification email
    await this.sendOtp(user.id, user.email, 'EMAIL_VERIFICATION');

    // Generate tokens
    const tokens = await this.generateTokens({
      id: user.id,
      email: user.email,
      role: user.role as UserRole,
    });

    return { user, tokens };
  }

  async login(email: string, password: string, rememberMe: boolean = false) {
    const user = await this.fastify.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new Error('INVALID_CREDENTIALS');
    }

    if (user.status !== 'ACTIVE' && user.status !== 'PENDING_VERIFICATION') {
      throw new Error('ACCOUNT_NOT_ACTIVE');
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      throw new Error('INVALID_CREDENTIALS');
    }

    // Update last login
    await this.fastify.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const tokens = await this.generateTokens({
      id: user.id,
      email: user.email,
      role: user.role as UserRole,
    });

    return { user, tokens };
  }

  async refreshTokens(refreshToken: string) {
    const verified = await this.verifyRefreshToken(refreshToken);
    if (!verified) {
      throw new Error('INVALID_REFRESH_TOKEN');
    }

    // Revoke the old token. Only one of several parallel requests can do so.
    const used = await this.fastify.prisma.refreshToken.updateMany({
      where: { token: refreshToken, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (!used.count) {
      this.fastify.log.warn({ userId: verified.userId }, 'Refresh token used twice');
      throw new Error('INVALID_REFRESH_TOKEN');
    }

    // Get user
    const user = await this.fastify.prisma.user.findUnique({
      where: { id: verified.userId },
      select: { id: true, email: true, role: true, status: true },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new Error('USER_NOT_ACTIVE');
    }

    return this.generateTokens({
      id: user.id,
      email: user.email,
      role: user.role as UserRole,
    });
  }

  async logout(refreshToken: string) {
    await this.revokeRefreshToken(refreshToken);
  }

  async logoutAll(userId: string) {
    await this.revokeAllUserTokens(userId);
  }

  async sendOtp(userId: string, contact: string, type: 'EMAIL_VERIFICATION' | 'PHONE_VERIFICATION' | 'PASSWORD_RESET' | 'LOGIN') {
    const code = randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Invalidate previous unused OTPs of same type
    await this.fastify.prisma.otpCode.updateMany({
      where: { userId, type, usedAt: null },
      data: { usedAt: new Date() },
    });

    await this.fastify.prisma.otpCode.create({
      data: {
        code,
        userId,
        type,
        expiresAt,
      },
    });

    // TODO: Send email/SMS
    // For now, log the code (development only)
    if (process.env.NODE_ENV !== 'production') {
      this.fastify.log.info(`OTP for ${type} to ${contact}: ${code}`);
    }

    // In development, store in Redis for easy testing
    if (this.fastify.redis) {
      await this.fastify.redis.setex(`otp:${userId}:${type}`, 600, code);
    }

    return { message: 'OTP sent successfully' };
  }

  async verifyOtp(userId: string, code: string, type: 'EMAIL_VERIFICATION' | 'PHONE_VERIFICATION' | 'PASSWORD_RESET' | 'LOGIN') {
    const otp = await this.fastify.prisma.otpCode.findFirst({
      where: { userId, code, type, usedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    if (!otp) {
      throw new Error('INVALID_OTP');
    }

    if (otp.expiresAt < new Date()) {
      throw new Error('OTP_EXPIRED');
    }

    // Mark as used
    await this.fastify.prisma.otpCode.update({
      where: { id: otp.id },
      data: { usedAt: new Date() },
    });

    // If email verification, activate user
    if (type === 'EMAIL_VERIFICATION') {
      await this.fastify.prisma.user.update({
        where: { id: userId },
        data: { emailVerified: true },
      });
      await this.fastify.prisma.user.updateMany({
        where: { id: userId, status: 'PENDING_VERIFICATION' },
        data: { status: 'ACTIVE' as UserStatus },
      });
    }

    // If phone verification
    if (type === 'PHONE_VERIFICATION') {
      await this.fastify.prisma.user.update({
        where: { id: userId },
        data: { phoneVerified: true },
      });
    }

    return { message: 'Verification successful' };
  }

  async forgotPassword(email: string) {
    const user = await this.fastify.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      // Don't reveal if email exists
      return { message: 'If the email exists, a reset link has been sent' };
    }

    await this.sendOtp(user.id, email, 'PASSWORD_RESET');

    return { message: 'If the email exists, a reset link has been sent' };
  }

  async resetPassword(email: string, token: string, password: string) {
    // For simplicity, we use the OTP as the reset token
    // In production, use a separate reset token with longer expiry
    const otp = await this.fastify.prisma.otpCode.findFirst({
      where: { code: token, type: 'PASSWORD_RESET', usedAt: null, user: { email } },
      orderBy: { createdAt: 'desc' },
    });

    if (!otp || otp.expiresAt < new Date()) {
      throw new Error('INVALID_RESET_TOKEN');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await this.fastify.prisma.user.update({
      where: { id: otp.userId },
      data: { passwordHash },
    });

    // Mark OTP as used
    await this.fastify.prisma.otpCode.update({
      where: { id: otp.id },
      data: { usedAt: new Date() },
    });

    // Revoke all refresh tokens for security
    await this.revokeAllUserTokens(otp.userId);

    return { message: 'Password reset successful' };
  }

  async verifyEmail(userId: string, code: string) {
    return this.verifyOtp(userId, code, 'EMAIL_VERIFICATION');
  }

  async verifyPhone(userId: string, code: string) {
    return this.verifyOtp(userId, code, 'PHONE_VERIFICATION');
  }

  async resendVerification(userId: string, type: 'EMAIL_VERIFICATION' | 'PHONE_VERIFICATION') {
    const user = await this.fastify.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    const contact = type === 'EMAIL_VERIFICATION' ? user.email : user.phone;
    if (!contact) {
      throw new Error('CONTACT_NOT_AVAILABLE');
    }

    return this.sendOtp(userId, contact, type);
  }

  async getProfile(userId: string) {
    const user = await this.fastify.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        phone: true,
        firstName: true,
        lastName: true,
        avatarUrl: true,
        role: true,
        status: true,
        emailVerified: true,
        phoneVerified: true,
        dateOfBirth: true,
        gender: true,
        preferredLanguage: true,
        timezone: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    return user;
  }

  async updateProfile(userId: string, data: {
    firstName?: string;
    lastName?: string;
    dateOfBirth?: Date | string;
    gender?: string;
    preferredLanguage?: string;
    timezone?: string;
  }) {
    const user = await this.fastify.prisma.user.update({
      where: { id: userId },
      data,
      select: {
        id: true,
        email: true,
        phone: true,
        firstName: true,
        lastName: true,
        avatarUrl: true,
        role: true,
        status: true,
        emailVerified: true,
        phoneVerified: true,
        dateOfBirth: true,
        gender: true,
        preferredLanguage: true,
        timezone: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });

    return user;
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.fastify.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    const validPassword = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!validPassword) {
      throw new Error('INVALID_CURRENT_PASSWORD');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await this.fastify.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    // Revoke all refresh tokens for security
    await this.revokeAllUserTokens(userId);

    return { message: 'Password changed successfully' };
  }

  async uploadAvatar(userId: string, file: Buffer, filename: string) {
    // Upload to MinIO
    if (!this.fastify.minio) {
      throw new Error('MINIO_NOT_AVAILABLE');
    }

    const objectName = `avatars/${userId}/${Date.now()}-${filename}`;
    await this.fastify.minio.putObject(
      process.env.MINIO_BUCKET || 'quickcart',
      objectName,
      file,
      file.length
    );

    const avatarUrl = `https://${process.env.MINIO_ENDPOINT || 'localhost'}:${process.env.MINIO_PORT || 9000}/${process.env.MINIO_BUCKET || 'quickcart'}/${objectName}`;

    await this.fastify.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
    });

    return { avatarUrl };
  }
}