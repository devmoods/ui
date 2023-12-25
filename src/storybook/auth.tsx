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
    const user = JSON.parse(window.localStorage.getItem('user') ?? 'null');
    return user as User | null;
  },
  async logout() {
    window.localStorage.removeItem('user');
    await Promise.resolve();
  },
  loginMethods: {
    async emailAndPassword(email: string, password: string) {
      await new Promise((resolve) => setTimeout(resolve, 400));

      if (password.length < 4 || !email.includes('@')) {
        throw new Error('Invalid Login');
      }

      const user: User = {
        id: '1',
        name: email.split('@')[0],
        email,
      };

      window.localStorage.setItem('user', JSON.stringify(user));

      return user;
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
