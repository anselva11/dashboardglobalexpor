import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid work email address."),
  password: z.string().min(1, "Password is required."),
  rememberMe: z.boolean().optional().default(false),
});

export const signUpSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters."),
    email: z.string().trim().email("Enter a valid work email address."),
    phone: z
      .string()
      .trim()
      .regex(/^[+\d\s()-]{7,25}$/, "Enter a valid phone number."),
    employeeId: z
      .string()
      .trim()
      .min(2, "Employee ID is required.")
      .max(40, "Employee ID is too long."),
    department: z.string().trim().min(2, "Department is required."),
    position: z.string().trim().min(2, "Position is required."),
    password: z
      .string()
      .min(10, "Password must be at least 10 characters.")
      .regex(/[A-Z]/, "Password must include at least one uppercase letter.")
      .regex(/[a-z]/, "Password must include at least one lowercase letter.")
      .regex(/[0-9]/, "Password must include at least one number."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid work email address."),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(10, "Password must be at least 10 characters.")
      .regex(/[A-Z]/, "Include an uppercase letter.")
      .regex(/[0-9]/, "Include a number."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required."),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{7,25}$/, "Enter a valid phone number.")
    .optional()
    .or(z.literal("")),
  department: z.string().trim().optional(),
  position: z.string().trim().optional(),
});
