import { createAuth } from '../useAuth';
import { useMutation } from '../useQuery';

interface User {
  id: string;
  email: string;
  name: string;
}

const { useAuth, AuthProvider } = createAuth({
  async refreshUser() {
    // Typically make a server request to get a cookie set
    await new Promise((resolve) => setTimeout(resolve, 400));
    return null as User | null;
  },
  async logout() {
    await Promise.resolve();
  },
  loginMethods: {
    async emailAndPassword(email: string, password: string) {
      await new Promise((resolve) => setTimeout(resolve, 400));

      if (password.length < 4 || !email.includes('@')) {
        throw new Error('Invalid Login');
      }

      return {
        id: '1',
        name: email.split('@')[0],
        email,
      } as User;
    },
  },
});

export { useAuth, AuthProvider };

export function useEmailPasswordLoginMutation() {
  const auth = useAuth();
  return useMutation<{ email: string; password: string }, any>(
    async (input) => {
      const result = await auth.login.emailAndPassword(
        input.email,
        input.password,
      );
      return result;
    },
  );
}
