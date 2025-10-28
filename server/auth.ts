import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { db } from './db';
import { adminUsers, serviceProviderUsers } from '@shared/schema';
import { eq, and, or } from 'drizzle-orm';

export interface AdminAuthResult {
  success: boolean;
  user?: {
    id: number;
    username: string;
    email: string;
    firstName?: string;
    lastName?: string;
    role: string;
  };
  error?: string;
}

export interface ServiceProviderAuthResult {
  success: boolean;
  user?: {
    id: number;
    serviceProvider: string;
    username: string;
    email: string;
    firstName?: string;
    lastName?: string;
    role: string;
    permissions?: any;
  };
  error?: string;
}

export class AuthService {
  // Hash password using bcrypt
  static async hashPassword(password: string): Promise<string> {
    const saltRounds = 12;
    return await bcrypt.hash(password, saltRounds);
  }

  // Verify password
  static async verifyPassword(password: string, hash: string): Promise<boolean> {
    return await bcrypt.compare(password, hash);
  }

  // Authenticate admin user
  static async authenticateAdmin(username: string, password: string): Promise<AdminAuthResult> {
    try {
      const [user] = await db
        .select()
        .from(adminUsers)
        .where(and(
          eq(adminUsers.username, username),
          eq(adminUsers.isActive, true)
        ));

      if (!user) {
        return {
          success: false,
          error: 'Usuario no encontrado o inactivo'
        };
      }

      const isValidPassword = await this.verifyPassword(password, user.password);
      
      if (!isValidPassword) {
        return {
          success: false,
          error: 'Credenciales inválidas'
        };
      }

      // Update last login
      await db
        .update(adminUsers)
        .set({ lastLogin: new Date() })
        .where(eq(adminUsers.id, user.id));

      return {
        success: true,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          firstName: user.firstName || undefined,
          lastName: user.lastName || undefined,
          role: user.role
        }
      };
    } catch (error) {
      console.error('Admin authentication error:', error);
      return {
        success: false,
        error: 'Error interno del servidor'
      };
    }
  }

  // Authenticate service provider user
  static async authenticateServiceProviderUser(
    serviceProvider: string,
    username: string,
    password: string
  ): Promise<ServiceProviderAuthResult> {
    try {
      const [user] = await db
        .select()
        .from(serviceProviderUsers)
        .where(and(
          eq(serviceProviderUsers.serviceProvider, serviceProvider),
          eq(serviceProviderUsers.username, username),
          eq(serviceProviderUsers.isActive, true)
        ));

      if (!user) {
        return {
          success: false,
          error: 'Usuario no encontrado o inactivo'
        };
      }

      const isValidPassword = await this.verifyPassword(password, user.password);
      
      if (!isValidPassword) {
        return {
          success: false,
          error: 'Credenciales inválidas'
        };
      }

      // Update last login
      await db
        .update(serviceProviderUsers)
        .set({ lastLogin: new Date() })
        .where(eq(serviceProviderUsers.id, user.id));

      return {
        success: true,
        user: {
          id: user.id,
          serviceProvider: user.serviceProvider,
          username: user.username,
          email: user.email,
          firstName: user.firstName || undefined,
          lastName: user.lastName || undefined,
          role: user.role,
          permissions: user.permissions
        }
      };
    } catch (error) {
      console.error('Service provider authentication error:', error);
      return {
        success: false,
        error: 'Error interno del servidor'
      };
    }
  }

  // Create admin user
  static async createAdminUser(userData: {
    username: string;
    password: string;
    email: string;
    firstName?: string;
    lastName?: string;
    role?: string;
  }): Promise<AdminAuthResult> {
    try {
      // Check if username already exists
      const [existingUser] = await db
        .select()
        .from(adminUsers)
        .where(eq(adminUsers.username, userData.username));

      if (existingUser) {
        return {
          success: false,
          error: 'El nombre de usuario ya existe'
        };
      }

      // Hash password
      const hashedPassword = await this.hashPassword(userData.password);

      // Create user
      const [newUser] = await db
        .insert(adminUsers)
        .values({
          username: userData.username,
          password: hashedPassword,
          email: userData.email,
          firstName: userData.firstName,
          lastName: userData.lastName,
          role: userData.role || 'system_admin'
        })
        .returning();

      return {
        success: true,
        user: {
          id: newUser.id,
          username: newUser.username,
          email: newUser.email,
          firstName: newUser.firstName || undefined,
          lastName: newUser.lastName || undefined,
          role: newUser.role
        }
      };
    } catch (error) {
      console.error('Create admin user error:', error);
      return {
        success: false,
        error: 'Error al crear el usuario administrador'
      };
    }
  }

  // Create service provider user
  static async createServiceProviderUser(userData: {
    serviceProvider: string;
    username: string;
    password: string;
    email: string;
    firstName?: string;
    lastName?: string;
    role?: string;
    permissions?: any;
    createdBy: number;
  }): Promise<ServiceProviderAuthResult> {
    try {
      // Check if username already exists for this service provider
      const [existingUser] = await db
        .select()
        .from(serviceProviderUsers)
        .where(and(
          eq(serviceProviderUsers.serviceProvider, userData.serviceProvider),
          eq(serviceProviderUsers.username, userData.username)
        ));

      if (existingUser) {
        return {
          success: false,
          error: 'El nombre de usuario ya existe para esta prestadora'
        };
      }

      // Hash password
      const hashedPassword = await this.hashPassword(userData.password);

      // Create user
      const [newUser] = await db
        .insert(serviceProviderUsers)
        .values({
          serviceProvider: userData.serviceProvider,
          username: userData.username,
          password: hashedPassword,
          email: userData.email,
          firstName: userData.firstName,
          lastName: userData.lastName,
          role: userData.role || 'viewer',
          permissions: userData.permissions,
          createdBy: userData.createdBy
        })
        .returning();

      return {
        success: true,
        user: {
          id: newUser.id,
          serviceProvider: newUser.serviceProvider,
          username: newUser.username,
          email: newUser.email,
          firstName: newUser.firstName || undefined,
          lastName: newUser.lastName || undefined,
          role: newUser.role,
          permissions: newUser.permissions
        }
      };
    } catch (error) {
      console.error('Create service provider user error:', error);
      return {
        success: false,
        error: 'Error al crear el usuario'
      };
    }
  }

  // Generate a random reset token
  static generateResetToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  // Request password reset for admin or service provider user
  static async requestPasswordReset(username: string, isAdmin: boolean, serviceProvider?: string): Promise<{
    success: boolean;
    message: string;
    resetToken?: string;
  }> {
    try {
      if (isAdmin) {
        // Find admin user by username or email
        const [user] = await db
          .select()
          .from(adminUsers)
          .where(
            and(
              or(
                eq(adminUsers.username, username),
                eq(adminUsers.email, username)
              ),
              eq(adminUsers.isActive, true)
            )
          );

        if (!user) {
          return {
            success: false,
            message: 'Usuario no encontrado'
          };
        }

        const resetToken = this.generateResetToken();
        const resetTokenExpiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutos

        await db
          .update(adminUsers)
          .set({
            resetToken,
            resetTokenExpiry
          })
          .where(eq(adminUsers.id, user.id));

        return {
          success: true,
          message: 'Token de recuperación generado',
          resetToken
        };
      } else {
        // Service provider user
        if (!serviceProvider) {
          return {
            success: false,
            message: 'Prestadora de servicio requerida'
          };
        }

        const [user] = await db
          .select()
          .from(serviceProviderUsers)
          .where(
            and(
              eq(serviceProviderUsers.serviceProvider, serviceProvider),
              or(
                eq(serviceProviderUsers.username, username),
                eq(serviceProviderUsers.email, username)
              ),
              eq(serviceProviderUsers.isActive, true)
            )
          );

        if (!user) {
          return {
            success: false,
            message: 'Usuario no encontrado'
          };
        }

        const resetToken = this.generateResetToken();
        const resetTokenExpiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutos

        await db
          .update(serviceProviderUsers)
          .set({
            resetToken,
            resetTokenExpiry
          })
          .where(eq(serviceProviderUsers.id, user.id));

        return {
          success: true,
          message: 'Token de recuperación generado',
          resetToken
        };
      }
    } catch (error) {
      console.error('Request password reset error:', error);
      return {
        success: false,
        message: 'Error al solicitar recuperación de contraseña'
      };
    }
  }

  // Verify reset token
  static async verifyResetToken(token: string, isAdmin: boolean, serviceProvider?: string): Promise<{
    success: boolean;
    message: string;
    userId?: number;
    username?: string;
  }> {
    try {
      if (isAdmin) {
        const [user] = await db
          .select()
          .from(adminUsers)
          .where(
            and(
              eq(adminUsers.resetToken, token),
              eq(adminUsers.isActive, true)
            )
          );

        if (!user) {
          return {
            success: false,
            message: 'Token inválido'
          };
        }

        if (!user.resetTokenExpiry || user.resetTokenExpiry < new Date()) {
          return {
            success: false,
            message: 'Token expirado'
          };
        }

        return {
          success: true,
          message: 'Token válido',
          userId: user.id,
          username: user.username
        };
      } else {
        if (!serviceProvider) {
          return {
            success: false,
            message: 'Prestadora de servicio requerida'
          };
        }

        const [user] = await db
          .select()
          .from(serviceProviderUsers)
          .where(
            and(
              eq(serviceProviderUsers.serviceProvider, serviceProvider),
              eq(serviceProviderUsers.resetToken, token),
              eq(serviceProviderUsers.isActive, true)
            )
          );

        if (!user) {
          return {
            success: false,
            message: 'Token inválido'
          };
        }

        if (!user.resetTokenExpiry || user.resetTokenExpiry < new Date()) {
          return {
            success: false,
            message: 'Token expirado'
          };
        }

        return {
          success: true,
          message: 'Token válido',
          userId: user.id,
          username: user.username
        };
      }
    } catch (error) {
      console.error('Verify reset token error:', error);
      return {
        success: false,
        message: 'Error al verificar token'
      };
    }
  }

  // Reset password using token
  static async resetPassword(token: string, newPassword: string, isAdmin: boolean, serviceProvider?: string): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      // First verify the token
      const verification = await this.verifyResetToken(token, isAdmin, serviceProvider);
      
      if (!verification.success || !verification.userId) {
        return {
          success: false,
          message: verification.message
        };
      }

      const hashedPassword = await this.hashPassword(newPassword);

      if (isAdmin) {
        await db
          .update(adminUsers)
          .set({
            password: hashedPassword,
            resetToken: null,
            resetTokenExpiry: null
          })
          .where(eq(adminUsers.id, verification.userId));
      } else {
        if (!serviceProvider) {
          return {
            success: false,
            message: 'Prestadora de servicio requerida'
          };
        }

        await db
          .update(serviceProviderUsers)
          .set({
            password: hashedPassword,
            resetToken: null,
            resetTokenExpiry: null
          })
          .where(eq(serviceProviderUsers.id, verification.userId));
      }

      return {
        success: true,
        message: 'Contraseña actualizada exitosamente'
      };
    } catch (error) {
      console.error('Reset password error:', error);
      return {
        success: false,
        message: 'Error al restablecer la contraseña'
      };
    }
  }

  // Change admin user password
  static async changeAdminPassword(
    userId: number,
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const [user] = await db
        .select()
        .from(adminUsers)
        .where(eq(adminUsers.id, userId));

      if (!user) {
        return {
          success: false,
          error: 'Usuario no encontrado'
        };
      }

      const isValidPassword = await this.verifyPassword(currentPassword, user.password);
      
      if (!isValidPassword) {
        return {
          success: false,
          error: 'Contraseña actual incorrecta'
        };
      }

      const hashedPassword = await this.hashPassword(newPassword);

      await db
        .update(adminUsers)
        .set({ 
          password: hashedPassword,
          updatedAt: new Date()
        })
        .where(eq(adminUsers.id, userId));

      return {
        success: true
      };
    } catch (error) {
      console.error('Change admin password error:', error);
      return {
        success: false,
        error: 'Error al cambiar la contraseña'
      };
    }
  }

  // Change service provider user password
  static async changeServiceProviderPassword(
    userId: number,
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const [user] = await db
        .select()
        .from(serviceProviderUsers)
        .where(eq(serviceProviderUsers.id, userId));

      if (!user) {
        return {
          success: false,
          error: 'Usuario no encontrado'
        };
      }

      const isValidPassword = await this.verifyPassword(currentPassword, user.password);
      
      if (!isValidPassword) {
        return {
          success: false,
          error: 'Contraseña actual incorrecta'
        };
      }

      const hashedPassword = await this.hashPassword(newPassword);

      await db
        .update(serviceProviderUsers)
        .set({ 
          password: hashedPassword,
          updatedAt: new Date()
        })
        .where(eq(serviceProviderUsers.id, userId));

      return {
        success: true
      };
    } catch (error) {
      console.error('Change service provider password error:', error);
      return {
        success: false,
        error: 'Error al cambiar la contraseña'
      };
    }
  }
}