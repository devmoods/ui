import styles from './ListGroup.module.scss';

import {
  createContext,
  type ElementType,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  use,
  useEffect,
  useId,
  useRef,
} from 'react';
import { IoIosArrowForward } from 'react-icons/io';

import { isEmptyNode } from './isEmptyNode';
import { type ResponsiveSpacingValue } from './Layout';
import { type ListGroupItemAction, useRowActions } from './ListGroupActions';
import { ListGroupAppearanceContext } from './listGroupAppearance';
import { responsiveCss } from './responsiveCss';
import { useLitRow } from './useLitRow';
import { withAs, cx, useForkedRef } from './utils';

export type { ListGroupItemAction } from './ListGroupActions';

export type ListGroupAppearance = 'default' | 'grouped';

export interface ListGroupProps {
  /**
   * No outer border or corners. Directly inside a `Card` or `Panel`, the
   * dividers reach the edges and the text lines up with the content.
   */
  flush?: boolean;
  /**
   * The space in each row. Defaults to `s`, and to `15px 16px` in the grouped
   * look.
   */
  padding?: ResponsiveSpacingValue;
  /**
   * `grouped` is the look of a list in iOS: rows in a card with round corners
   * and a soft shadow. A pressed row turns gray, and in a
   * `MobileNavigationStack` the row that opened a page stays gray until the
   * user comes back. Set it for the whole app with `listGroup.appearance` in
   * the theme. Defaults to that, or `default`.
   */
  appearance?: ListGroupAppearance;
  /**
   * A small heading over the list, which also names it. When it comes and
   * goes, pass it each time, also when it is empty, so the rows keep their
   * state. The same goes for `footer`.
   */
  header?: ReactNode;
  /** A number after the heading, like how many rows there are. */
  headerCount?: ReactNode;
  /** The heading level of `header`. Defaults to `h2`. */
  headerAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'div';
  /** A small note under the list. */
  footer?: ReactNode;
}

// Whether the rows must be `li`, for a row with `as` set to a component.
const IsListContext = createContext(true);

export const ListGroup = withAs<ListGroupProps, 'ul'>(
  function ListGroup(allProps) {
    const {
      as: Component = 'ul',
      className,
      flush,
      style,
      appearance,
      padding,
      header,
      headerCount,
      headerAs: Header = 'h2',
      footer,
      ref,
      ...props
    } = allProps;
    const themeAppearance = use(ListGroupAppearanceContext);
    const isGrouped = (appearance ?? themeAppearance) === 'grouped';
    // In a Card or Panel, that is the card.
    const isCard = isGrouped && !flush;
    const rowPadding = padding ?? (isCard ? undefined : 's');
    const headerId = useId();
    const hasHeader = !isEmptyNode(header);
    const hasFooter = !isEmptyNode(footer);
    // Also when they are empty right now: an element around the list that comes
    // and goes would make the rows again, and lose what is typed in them.
    const hasSlots = 'header' in allProps || 'footer' in allProps;
    const hadSlots = useRef(hasSlots);
    useEffect(() => {
      if (
        process.env.NODE_ENV !== 'production' &&
        hadSlots.current !== hasSlots
      ) {
        // oxlint-disable-next-line no-console
        console.warn(
          '@devmoods/ui: ListGroup: `header` or `footer` came or went, so the rows were made again and lost their state. Pass the prop each time, also when it is empty, like `footer={error}`.',
        );
      }
      hadSlots.current = hasSlots;
    }, [hasSlots]);
    const isList = ['ul', 'ol', 'menu'].includes(Component);
    const litRowRef = useLitRow(isGrouped);
    const listRef = useForkedRef(ref, litRowRef);

    const list = (
      <Component
        // A `div` needs a role to have a name.
        role={hasHeader && !isList ? 'group' : undefined}
        aria-labelledby={
          hasHeader && props['aria-label'] == null ? headerId : undefined
        }
        {...props}
        ref={listRef}
        className={cx(
          styles.listGroup,
          isGrouped && styles.grouped,
          isCard && styles.card,
          className,
        )}
        style={{
          ...(rowPadding != null && {
            ['--list-group-padding' as string]: responsiveCss(
              rowPadding,
              (x) => `var(--spacing-${x})`,
            ),
          }),
          ...style,
        }}
        data-flush={flush}
        data-list-group=""
      />
    );

    return (
      <IsListContext value={isList}>
        {hasSlots ? (
          <div className={styles.group}>
            {hasHeader && (
              <div className={styles.header}>
                <Header id={headerId} className={styles.heading}>
                  {header}
                </Header>
                {!isEmptyNode(headerCount) && (
                  <span className={styles.count}>{headerCount}</span>
                )}
              </div>
            )}
            {list}
            {hasFooter && <div className={styles.footer}>{footer}</div>}
          </div>
        ) : (
          list
        )}
      </IsListContext>
    );
  },
);

export type ListGroupItemMarker = 'danger' | 'warning' | 'success' | 'info';

export interface ListGroupItemProps {
  /** Icon, avatar or checkbox before the text. */
  start?: ReactNode;
  /** Put a `LinkOverlay` in the title to make the whole row clickable. */
  title?: ReactNode;
  description?: ReactNode;
  /** Value, badge or button after the text. */
  end?: ReactNode;
  /** An arrow at the end, for a row that opens a page. */
  chevron?: boolean;
  /**
   * A thin colored bar at the start, for a row that needs the user. Not all
   * see the color, and screen readers do not read it, so say it with text in
   * the row too.
   */
  marker?: ListGroupItemMarker;
  /**
   * What the user can do with the row. A swipe toward the start shows them
   * as buttons, and a long press, a right click, the menu key or a button
   * that shows with focus opens a menu with them. An empty list is the same
   * as none.
   */
  actions?: readonly ListGroupItemAction[];
}

export const ListGroupItem = withAs<ListGroupItemProps, 'li'>(
  function ListGroupItem({
    as: Component = 'li',
    className,
    start,
    title,
    description,
    end,
    chevron = false,
    marker,
    actions,
    children,
    ...props
  }) {
    const { rowProps, parts, labelId } = useRowActions(actions);
    const isInList = use(IsListContext);
    const isPlain =
      !chevron &&
      actions === undefined &&
      [start, title, description, end].every(isEmptyNode);
    const hasTitle = !isEmptyNode(title);

    const content = isPlain ? (
      children
    ) : (
      <>
        {!isEmptyNode(start) && <div className={styles.start}>{start}</div>}
        <div
          className={styles.content}
          id={rowProps && !hasTitle ? labelId : undefined}
        >
          {hasTitle && (
            <div className={styles.title} id={rowProps ? labelId : undefined}>
              {title}
            </div>
          )}
          {!isEmptyNode(description) && (
            <div className={styles.description}>{description}</div>
          )}
          {children}
        </div>
        {(chevron || !isEmptyNode(end)) && (
          <div className={styles.end}>
            {end}
            {chevron && (
              <IoIosArrowForward className={styles.chevron} aria-hidden />
            )}
          </div>
        )}
      </>
    );
    const itemProps = {
      ...props,
      // The menu is in a portal, and its clicks come here too.
      onClick:
        props.onClick &&
        ((event: MouseEvent<HTMLLIElement>) => {
          if (!(event.target as Element).closest('[data-row-actions]')) {
            props.onClick?.(event);
          }
        }),
      className: cx(
        styles.listGroupItem,
        !isPlain && styles.rich,
        marker && styles.marked,
        className,
      ),
      'data-marker': marker,
      // A table row with a list in a cell leaves the row's link to it.
      'data-link-overlay-holder': '',
    };

    // A link or a button can not hold the buttons of the actions, so the row
    // is then a box around both. Not when `actions` is an empty list either:
    // the row would be made again when it gets one.
    if (actions !== undefined && isControl(Component, isInList)) {
      return (
        <div className={cx(styles.listGroupItem, styles.holder)} {...rowProps}>
          <Component {...itemProps}>{content}</Component>
          {parts}
        </div>
      );
    }

    // An empty list renders the same way, so the content stays when the
    // actions come or go.
    return (
      <Component
        {...itemProps}
        {...(rowProps && {
          ...rowProps,
          onPointerDown: (event: PointerEvent<HTMLLIElement>) => {
            props.onPointerDown?.(event);
            rowProps.onPointerDown(event);
          },
          onContextMenu: (event: MouseEvent<HTMLLIElement>) => {
            props.onContextMenu?.(event);
            rowProps.onContextMenu(event);
          },
        })}
      >
        {/* Only the children, when `as` takes a single child. */}
        {actions === undefined ? (
          content
        ) : (
          <>
            {content}
            {parts}
          </>
        )}
      </Component>
    );
  },
);

// A component, like the link of a router, is taken as a link when the list
// is not a `ul` or `ol`, where every row must be an `li`.
function isControl(component: ElementType, isInList: boolean) {
  return typeof component === 'string'
    ? ['a', 'button', 'label'].includes(component)
    : !isInList;
}
