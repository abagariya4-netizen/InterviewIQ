import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import prisma from "@/lib/db";
import bcrypt from "bcryptjs";

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt"
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email (@thesleepcompany.in)", type: "email", placeholder: "hr@thesleepcompany.in" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        
        // Check database first
        const dbUser = await prisma.user.findUnique({
          where: { email: credentials.email }
        });

        if (dbUser && dbUser.password) {
          const isValid = await bcrypt.compare(credentials.password, dbUser.password);
          if (isValid) {
            return { id: dbUser.id, name: dbUser.name, email: dbUser.email };
          }
        }

        // Fallback to original mock validation for Sleep Company domain
        if (!credentials.email.endsWith("@thesleepcompany.in")) {
          throw new Error("Access restricted to The Sleep Company domain or registered accounts.");
        }

        if (credentials.password === "password") {
          return { id: "1", name: "Interviewer", email: credentials.email };
        }
        
        return null;
      }
    })
  ],
  callbacks: {
    async signIn({ user }) {
      if (user.email?.endsWith("@thesleepcompany.in")) {
        return true;
      }
      
      // Also allow database users to sign in
      const dbUser = await prisma.user.findUnique({
        where: { email: user.email || "" }
      });
      if (dbUser) {
        return true;
      }
      
      return false;
    }
  },
  pages: {
    signIn: "/auth/signin" // Custom sign in page
  }
};
