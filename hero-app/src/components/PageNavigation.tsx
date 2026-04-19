import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const PageNavigation = () => {
  const pathname = usePathname();
  
  return (
    <nav className="bg-gray-900 py-3 px-4 mb-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between">
          <div className="flex items-center">
            <Link href="/" className="text-xl font-semibold text-yellow-500">
              Eidos
            </Link>
          </div>
          
          <ul className="flex space-x-4 text-sm">
            <li>
              <Link 
                href="/upload" 
                className={`px-3 py-2 rounded-md ${pathname === '/upload' ? 'bg-gray-800 text-white' : 'text-gray-300 hover:bg-gray-800 hover:text-white'}`}
              >
                Upload
              </Link>
            </li>
            <li>
              <Link 
                href="/apex" 
                className={`px-3 py-2 rounded-md ${pathname === '/apex' ? 'bg-gray-800 text-white' : 'text-gray-300 hover:bg-gray-800 hover:text-white'}`}
              >
                Apex
              </Link>
            </li>
            <li>
              <Link 
                href="/trainer" 
                className={`px-3 py-2 rounded-md ${pathname === '/trainer' ? 'bg-gray-800 text-white' : 'text-gray-300 hover:bg-gray-800 hover:text-white'}`}
              >
                Trainer
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  );
};

export default PageNavigation; 