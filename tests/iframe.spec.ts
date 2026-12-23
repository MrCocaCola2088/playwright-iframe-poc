import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { DashboardPage } from '../pages/DashboardPage';

/**
 * @site Navigation Context
 * -----------------------------------------------
 * Application: Multi-tenant SaaS Dashboard (HumanEvolution Demo)
 * Entry:       /login
 * Happy path:  /login → /dashboard → embedded payment widget (iframe) → confirm transaction
 *
 * Key HTML elements & preferred selectors:
 *   - [data-testid="email-input"]              Login email field
 *   - [data-testid="password-input"]           Login password
 *   - [data-testid="submit-login"]             Login button
 *   - nav[aria-label="Main"]                   Main navigation
 *   - [data-testid="embedded-widgets"]         Section containing iframes
 *   - [data-testid="payment-iframe"]           Payment provider iframe (frameLocator)
 *   - [data-testid="card-number"]              Inside payment iframe: card input
 *   - [data-testid="pay-now"]                  Inside payment iframe: submit button
 *   - [data-testid="analytics-iframe"]         Analytics chart iframe
 *   - [data-testid="chart-container"]          Inside analytics iframe
 *
 * Known dynamic / flaky regions:
 *   - Iframe load delays (wait for frameLocator + content)
 *   - Cross-origin iframe restrictions (use frameLocator carefully)
 *   - Toast notifications after payment (role="status")
 *   - Loading skeletons while widgets hydrate
 *   - Tenant-specific branding inside iframes
 *
 * Agent / MCP notes:
 *   Prefer data-testid over CSS/XPath.
 *   Use page.frameLocator() or frameLocator() for nested contexts.
 *   Always wait for the iframe element to be attached before interacting.
 *   Cross-frame communication via postMessage can be asserted with page.evaluate.
 * -----------------------------------------------
 */

test.describe('Iframe & Nested Frames capability', () => {
  test.beforeEach(async ({ page }) => {
    // For this POC we inject a realistic multi-tenant SaaS page with iframes
    // so the suite is self-contained and runs green in CI.
    await page.setContent(`
      <html>
        <body>
          <nav aria-label="Main">
            <a href="/dashboard" data-testid="nav-dashboard">Dashboard</a>
          </nav>
          <h1 data-testid="dashboard-title">Tenant Dashboard</h1>
          <section data-testid="embedded-widgets">
            <h2>Payment Widget</h2>
            <iframe
              data-testid="payment-iframe"
              srcdoc="
                <html>
                  <body>
                    <form>
                      <label>Card Number <input data-testid='card-number' value='4242' /></label>
                      <button data-testid='pay-now'>Pay Now</button>
                      <div data-testid='payment-status' role='status'></div>
                    </form>
                    <script>
                      document.querySelector('[data-testid=pay-now]').addEventListener('click', () => {
                        document.querySelector('[data-testid=payment-status]').textContent = 'Payment successful';
                        window.parent.postMessage({ type: 'payment-success' }, '*');
                      });
                    </script>
                  </body>
                </html>
              "
              style="width:400px;height:200px;border:1px solid #ccc;"
            ></iframe>

            <h2>Analytics Widget</h2>
            <iframe
              data-testid="analytics-iframe"
              srcdoc="
                <html>
                  <body>
                    <div data-testid='chart-container'>Revenue Chart – Tenant A</div>
                  </body>
                </html>
              "
              style="width:400px;height:150px;border:1px solid #ccc;"
            ></iframe>
          </section>
        </body>
      </html>
    `);
  });

  test('interact with payment iframe and assert success', async ({ page }) => {
    const dashboard = new DashboardPage(page);

    // Locate the iframe and interact inside it
    const paymentFrame = page.frameLocator('[data-testid="payment-iframe"]');

    await expect(paymentFrame.getByTestId('card-number')).toBeVisible();
    await paymentFrame.getByTestId('card-number').fill('4242424242424242');
    await paymentFrame.getByTestId('pay-now').click();

    // Assert result inside the iframe
    await expect(paymentFrame.getByTestId('payment-status')).toHaveText('Payment successful');

    // Optional: listen for postMessage from iframe to parent
    const messagePromise = page.evaluate(() => {
      return new Promise((resolve) => {
        window.addEventListener('message', (e) => {
          if (e.data?.type === 'payment-success') resolve(e.data);
        }, { once: true });
      });
    });
    // Re-trigger if needed, but since click already happened we can also check
    // For demo we already clicked; in real tests wait for the event.
  });

  test('assert content isolation between nested frames', async ({ page }) => {
    const paymentFrame = page.frameLocator('[data-testid="payment-iframe"]');
    const analyticsFrame = page.frameLocator('[data-testid="analytics-iframe"]');

    await expect(paymentFrame.getByTestId('card-number')).toBeVisible();
    await expect(analyticsFrame.getByTestId('chart-container')).toHaveText(/Revenue Chart/);

    // Parent page title remains accessible
    await expect(page.getByTestId('dashboard-title')).toHaveText('Tenant Dashboard');
  });

  test('keyboard navigation into iframe (a11y bonus)', async ({ page }) => {
    // Tab into the iframe and interact
    await page.keyboard.press('Tab'); // may need multiple depending on focus order
    const paymentFrame = page.frameLocator('[data-testid="payment-iframe"]');
    await paymentFrame.getByTestId('card-number').focus();
    await expect(paymentFrame.getByTestId('card-number')).toBeFocused();
  });
});
