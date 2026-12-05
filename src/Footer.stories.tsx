import { useState } from 'react';
import {
  HiOutlineChatBubbleLeftRight,
  HiOutlineEnvelope,
  HiOutlineShoppingBag,
} from 'react-icons/hi2';

import { Button } from './Button';
import { Footer, FooterColumn } from './Footer';
import { Stack } from './Layout';
import {
  Intro,
  Playground as PlaygroundLayout,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'layout';

export function Playground() {
  const [brand, setBrand] = useState(true);
  const [columns, setColumns] = useState(true);
  const [bottom, setBottom] = useState(true);

  const code = jsx(
    'Footer',
    [
      brand && 'brand={<strong>Handleliste</strong>}',
      brand && 'description="Shared shopping lists for the whole family."',
      bottom &&
        'bottom={\n  <>\n    <span>© 2026 Handleliste AS</span>\n    <a href="/privacy">Privacy</a>\n  </>\n}',
    ],
    columns
      ? '<FooterColumn title="Product">\n  <a href="/pricing">Pricing</a>\n  <a href="/apps">Apps</a>\n</FooterColumn>\n<FooterColumn title="Help">\n  <a href="/contact">Contact us</a>\n</FooterColumn>'
      : undefined,
  );

  return (
    <>
      <Intro>
        The Footer is the last thing on every page of a site: the name, a few
        columns of links and a line with the copyright. Each{' '}
        <code>FooterColumn</code> is its own navigation landmark, and the links
        are big enough to tap.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Switch
              checked={brand}
              onChange={(e) => setBrand(e.currentTarget.checked)}
            >
              Brand and description
            </Switch>
            <Switch
              checked={columns}
              onChange={(e) => setColumns(e.currentTarget.checked)}
            >
              Columns
            </Switch>
            <Switch
              checked={bottom}
              onChange={(e) => setBottom(e.currentTarget.checked)}
            >
              Bottom line
            </Switch>
          </>
        }
      >
        <Footer
          brand={brand ? <strong>Handleliste</strong> : undefined}
          description={
            brand ? 'Shared shopping lists for the whole family.' : undefined
          }
          bottom={
            bottom ? (
              <>
                <span>© 2026 Handleliste AS</span>
                <a href="#privacy">Privacy</a>
              </>
            ) : undefined
          }
        >
          {columns ? (
            <>
              <FooterColumn title="Product">
                <a href="#pricing">Pricing</a>
                <a href="#apps">Apps</a>
              </FooterColumn>
              <FooterColumn title="Help">
                <a href="#contact">Contact us</a>
              </FooterColumn>
            </>
          ) : undefined}
        </Footer>
      </PlaygroundLayout>
    </>
  );
}

/** The footer of a web shop, with contact info under the brand. The columns wrap to fit: four on a desktop, fewer on a phone. */
export function WebShop() {
  return (
    <Footer
      brand={
        <span className="dmk-text-with-icon dmk-text-title3">
          <HiOutlineShoppingBag aria-hidden /> Fjellbutikken
        </span>
      }
      description={
        <Stack spacing="xs">
          <span>Outdoor gear from Norwegian makers, sent from Lom.</span>
          <span className="dmk-text-with-icon">
            <HiOutlineEnvelope aria-hidden /> hei@fjellbutikken.no
          </span>
        </Stack>
      }
      bottom={
        <>
          <span>© 2026 Fjellbutikken AS · Org.nr. 923 456 789</span>
          <a href="#terms">Terms of sale</a>
          <a href="#privacy">Privacy</a>
          <a href="#cookies">Cookies</a>
        </>
      }
    >
      <FooterColumn title="Shop">
        <a href="#jackets">Jackets</a>
        <a href="#boots">Boots</a>
        <a href="#tents">Tents</a>
        <a href="#sale">Sale</a>
      </FooterColumn>
      <FooterColumn title="Customer service">
        <a href="#delivery">Delivery</a>
        <a href="#returns">Returns and exchanges</a>
        <a href="#warranty">Warranty</a>
      </FooterColumn>
      <FooterColumn title="About us">
        <a href="#story">Our story</a>
        <a href="#stores">Stores in Lom and Oslo</a>
        <a href="#jobs">Jobs</a>
      </FooterColumn>
      <FooterColumn title="Follow us">
        <a href="#instagram">Instagram</a>
        <a href="#newsletter">Newsletter</a>
      </FooterColumn>
    </Footer>
  );
}

/** A small footer for an app: the name and one line of links. A button can sit next to the links. */
export function AppFooter() {
  return (
    <Footer
      brand={<strong>Løpelogg</strong>}
      bottom={
        <>
          <span>Version 4.2.0</span>
          <a href="#status">Status</a>
          <a href="#privacy">Privacy</a>
          <Button variant="text" size="s">
            <span className="dmk-text-with-icon">
              <HiOutlineChatBubbleLeftRight aria-hidden /> Send feedback
            </span>
          </Button>
        </>
      }
    />
  );
}
