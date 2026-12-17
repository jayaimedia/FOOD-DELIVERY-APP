import { FastifyPluginAsync } from 'fastify';
import { AuthService } from './service.js';
import type { Input } from '../../utils/validate.js';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  verifyPhoneSchema,
  sendOtpSchema,
  resendVerificationSchema,
  updateProfileSchema,
  changePasswordSchema,
} from './schemas.js';

const authRoutes: FastifyPluginAsync = async (fastify) => {
  const authService = new AuthService(fastify);

  // Unverified accounts fail `authenticate`, so verification only checks the token.
  const signedIn = async (request: any, reply: any) => {
    try {
      await request.jwtVerify();
    } catch {
      return reply.status(401).send({ statusCode: 401, error: 'Unauthorized', message: 'Invalid or expired token' });
    }
  };
  // Tight limit on routes where a password or 6-digit code can be guessed.
  const config = { rateLimit: { max: 5, timeWindow: '1 minute' } };

  // Register
  fastify.post<Input<typeof registerSchema>>('/auth/register', {
    schema: registerSchema,
  }, async (request, reply) => {
    try {
      const { user, tokens } = await authService.register(request.body);
      return reply.status(201).send({
        user: {
          id: user.id,
          email: user.email,
          phone: user.phone,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          status: user.status,
          emailVerified: user.emailVerified,
          phoneVerified: user.phoneVerified,
        },
        ...tokens,
      });
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'EMAIL_ALREADY_EXISTS') {
          return reply.status(409).send({ statusCode: 409, error: 'Conflict', message: 'Email already registered' });
        }
        if (error.message === 'PHONE_ALREADY_EXISTS') {
          return reply.status(409).send({ statusCode: 409, error: 'Conflict', message: 'Phone number already registered' });
        }
      }
      throw error;
    }
  });

  // Login
  fastify.post<Input<typeof loginSchema>>('/auth/login', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    schema: loginSchema,
  }, async (request, reply) => {
    try {
      const { user, tokens } = await authService.login(request.body.email, request.body.password, request.body.rememberMe);
      return {
        user: {
          id: user.id,
          email: user.email,
          phone: user.phone,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          status: user.status,
          emailVerified: user.emailVerified,
          phoneVerified: user.phoneVerified,
        },
        ...tokens,
      };
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'INVALID_CREDENTIALS') {
          return reply.status(401).send({ statusCode: 401, error: 'Unauthorized', message: 'Invalid email or password' });
        }
        if (error.message === 'ACCOUNT_NOT_ACTIVE') {
          return reply.status(403).send({ statusCode: 403, error: 'Forbidden', message: 'Account is not active' });
        }
      }
      throw error;
    }
  });

  // Refresh tokens
  fastify.post<Input<typeof refreshTokenSchema>>('/auth/refresh', {
    schema: refreshTokenSchema,
  }, async (request, reply) => {
    try {
      const tokens = await authService.refreshTokens(request.body.refreshToken);
      return tokens;
    } catch (error) {
      if (error instanceof Error && error.message === 'INVALID_REFRESH_TOKEN') {
        return reply.status(401).send({ statusCode: 401, error: 'Unauthorized', message: 'Invalid or expired refresh token' });
      }
      if (error instanceof Error && error.message === 'USER_NOT_ACTIVE') {
        return reply.status(403).send({ statusCode: 403, error: 'Forbidden', message: 'User account is not active' });
      }
      throw error;
    }
  });

  // Logout
  fastify.post<Input<typeof refreshTokenSchema>>('/auth/logout', {
    preHandler: [fastify.authenticate],
    schema: refreshTokenSchema,
  }, async (request, reply) => {
    await authService.logout(request.body.refreshToken);
    return { message: 'Logged out successfully' };
  });

  // Logout all devices
  fastify.post('/auth/logout-all', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    await authService.logoutAll(request.user!.id);
    return { message: 'Logged out from all devices' };
  });

  // Forgot password
  fastify.post<Input<typeof forgotPasswordSchema>>('/auth/forgot-password', {
    schema: forgotPasswordSchema,
  }, async (request, reply) => {
    return await authService.forgotPassword(request.body.email);
  });

  // Reset password
  fastify.post<Input<typeof resetPasswordSchema>>('/auth/reset-password', {
    config,
    schema: resetPasswordSchema,
  }, async (request, reply) => {
    try {
      return await authService.resetPassword(request.body.email, request.body.token, request.body.password);
    } catch (error) {
      if (error instanceof Error && error.message === 'INVALID_RESET_TOKEN') {
        return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Invalid or expired reset token' });
      }
      throw error;
    }
  });

  // Verify email
  fastify.post<Input<typeof verifyEmailSchema>>('/auth/verify-email', {
    config,
    preHandler: [signedIn],
    schema: verifyEmailSchema,
  }, async (request, reply) => {
    try {
      return await authService.verifyEmail(request.user!.id, request.body.token);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'INVALID_OTP') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Invalid verification token' });
        }
        if (error.message === 'OTP_EXPIRED') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Verification token has expired' });
        }
      }
      throw error;
    }
  });

  // Verify phone
  fastify.post<Input<typeof verifyPhoneSchema>>('/verify-phone', {
    preHandler: [fastify.authenticate],
    schema: verifyPhoneSchema,
  }, async (request, reply) => {
    try {
      return await authService.verifyPhone(request.user!.id, request.body.code);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'INVALID_OTP') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Invalid verification code' });
        }
        if (error.message === 'OTP_EXPIRED') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Verification code has expired' });
        }
      }
      throw error;
    }
  });

  // Send OTP
  fastify.post<Input<typeof sendOtpSchema>>('/auth/send-otp', {
    preHandler: [fastify.authenticate],
    schema: sendOtpSchema,
  }, async (request, reply) => {
    return await authService.sendOtp(request.user!.id, request.body.contact, request.body.type);
  });

  // Resend verification
  fastify.post<Input<typeof resendVerificationSchema>>('/auth/resend-verification', {
    config,
    preHandler: [signedIn],
    schema: resendVerificationSchema,
  }, async (request, reply) => {
    try {
      return await authService.resendVerification(request.user!.id, request.body.type);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'USER_NOT_FOUND') {
          return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'User not found' });
        }
        if (error.message === 'CONTACT_NOT_AVAILABLE') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'No contact information available for this verification type' });
        }
      }
      throw error;
    }
  });

  // Get current user profile
  fastify.get('/auth/me', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const profile = await authService.getProfile(request.user!.id);
    return profile;
  });

  // Update profile
  fastify.patch<Input<typeof updateProfileSchema>>('/auth/me', {
    preHandler: [fastify.authenticate],
    schema: updateProfileSchema,
  }, async (request, reply) => {
    const data = request.body;
    return await authService.updateProfile(request.user!.id, data);
  });

  // Change password
  fastify.post<Input<typeof changePasswordSchema>>('/auth/change-password', {
    preHandler: [fastify.authenticate],
    schema: changePasswordSchema,
  }, async (request, reply) => {
    try {
      return await authService.changePassword(request.user!.id, request.body.currentPassword, request.body.newPassword);
    } catch (error) {
      if (error instanceof Error && error.message === 'INVALID_CURRENT_PASSWORD') {
        return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Current password is incorrect' });
      }
      throw error;
    }
  });

  // Upload avatar
  fastify.post('/auth/me/avatar', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const data = await request.file();
    if (!data) {
      return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'No file uploaded' });
    }

    const buffer = await data.toBuffer();
    return await authService.uploadAvatar(request.user!.id, buffer, data.filename);
  });
};

export default authRoutes;