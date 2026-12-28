import { Redirect } from 'expo-router';

/** An old or mistyped address: the first page is more use than an error. */
export default function NotFound() {
  return <Redirect href="/" />;
}
