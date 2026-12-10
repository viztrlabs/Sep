import { redirect } from 'next/navigation';

export default function SplatsRedirectPage() {
  redirect('/admin/dashboard?section=spatial-pipeline');
}
