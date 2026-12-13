import { AuthForm } from './AuthForm';
export function CustomerAuth({ signup = false }: { signup?: boolean }) { return <AuthForm signup={signup} />; }
