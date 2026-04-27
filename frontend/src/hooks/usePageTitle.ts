import { useEffect } from 'react';

const APP_NAME = 'AI Learning Assistant';

/**
 * Sets the browser tab title. Automatically appends the app name.
 * e.g. usePageTitle('Dashboard') → "Dashboard | AI Learning Assistant"
 *      usePageTitle()            → "AI Learning Assistant"
 */
const usePageTitle = (pageTitle?: string) => {
  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} | ${APP_NAME}` : APP_NAME;
    return () => {
      document.title = APP_NAME; // reset on unmount
    };
  }, [pageTitle]);
};

export default usePageTitle;
