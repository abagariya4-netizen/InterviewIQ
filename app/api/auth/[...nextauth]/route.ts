import NextAuth, { NextAuthOptions } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import { PrismaAdapter } from "@auth/prisma-adapter"
import prisma from "@/lib/db"

export const authOptions: NextAuthOptions = {
  // adapter: PrismaAdapter(prisma), // Uncomment to use Prisma for session storage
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
        
        if (!credentials.email.endsWith("@thesleepcompany.in")) {
          throw new Error("Access restricted to The Sleep Company domain.");
        }

        // Mock validation for demo purposes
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
      return false;
    }
  },
  pages: {
    signIn: "/auth/signin" // Custom sign in page
  }
}

const handler = NextAuth(authOptions)

export { handler as GET, handler as POST }
