import { Outlet } from 'react-router-dom';
import { Toaster } from 'sonner';

export function Layout() {

  return (
    <>

      <main className='w-full flex flex-col gap-10 px-2.5'>
        <Outlet />
      </main>

      <Toaster
        position='bottom-center'
        richColors
        visibleToasts={10}
      />
    </>
  );
}
