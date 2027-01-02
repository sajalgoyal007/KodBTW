import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
export function DeveloperIdentitySection() {
  const { isAuthenticated } = useAuth();
  return (
    <section id="identity" className="kd-end">
      <div>
        <h2>One link for your coding profile.</h2>
        <p>Choose a username, connect your handles and share your progress. Search indexing is optional.</p>
      </div>
      <Link className="kod-btn-primary" to={isAuthenticated ? '/profile' : '/register'}>
        {isAuthenticated ? 'My profile' : 'Create your profile'} <ArrowRight size={17} />
      </Link>
    </section>
  );
}
