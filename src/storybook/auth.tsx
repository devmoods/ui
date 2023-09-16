import { createAuth } from '../useAuth';
import { useMutation } from '../useQuery';

const USERS = [
  {
    id: 1,
    name: 'admin',
    email: 'test@example.com',
  } as const,
];

const { useAuth, AuthProvider } = createAuth({
  async refreshUser() {
    // Typically make a server request to get a cookie set
    await new Promise((resolve) => setTimeout(resolve, 400));
    return USERS[0];
  },
  async logout() {
    await Promise.resolve();
  },
  loginMethods: {
    async emailAndPassword(email: string, password: string) {
      await new Promise((resolve) => setTimeout(resolve, 400));

      for (const user of USERS) {
        if (user.email === email && password === 'admin') {
          return user;
        }
      }

      throw new Error('Invalid Login');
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
