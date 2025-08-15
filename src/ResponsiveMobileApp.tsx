import styles from './ResponsiveMobileApp.module.scss';

import { useEffect, useRef, type ReactNode } from 'react';

import { Stack } from './Layout';
import { cx, withAs } from './utils';

export function ResponsiveMobileAppLayout({
  children,
  header,
}: {
  children: ReactNode;
  header: ReactNode;
}) {
  return (
    <div className={styles.root}>
      {header}
      <div className={styles.contentContainer}>
        <ResponsiveMobileAppContentView>
          <main>{children}</main>
        </ResponsiveMobileAppContentView>
      </div>
    </div>
  );
}

export function ResponsiveMobileAppHeader({
  title,
  children,
}: {
  title: ReactNode;
  children: ReactNode;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const headerCollapsedHeight = 40;

  useEffect(() => {
    const onScroll = () => {
      requestAnimationFrame(() => {
        if (titleRef.current) {
          const active =
            (document.scrollingElement?.scrollTop || 0) >=
            headerCollapsedHeight;
          titleRef.current.setAttribute(
            'data-visible',
            active ? 'true' : 'false',
          );
        }
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <header className={styles.header}>
      <div className={styles.navBar}>
        <ResponsiveMobileAppContentView className={styles.navBarContent}>
          {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */}
          <h1
            ref={titleRef}
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: 'smooth',
              })
            }
          >
            {title}
          </h1>
          <Stack
            horizontal
            spacing="xs"
            justifyContent="flex-end"
            alignItems="center"
          >
            {children}
          </Stack>
        </ResponsiveMobileAppContentView>
      </div>

      <ResponsiveMobileAppContentView>
        <h1 className={styles.heading} aria-hidden>
          <span>{title}</span>
        </h1>
      </ResponsiveMobileAppContentView>
    </header>
  );
}

interface ResponsiveMobileAppContentViewProps {}

export const ResponsiveMobileAppContentView = withAs<
  ResponsiveMobileAppContentViewProps,
  'div'
>(function ResponsiveMobileAppContentView({
  as: Component = 'div',
  className,
  ...props
}) {
  return <Component {...props} className={cx(styles.contentView, className)} />;
});
