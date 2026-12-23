import { Page, Locator, FrameLocator } from '@playwright/test';

export class DashboardPage {
  readonly page: Page;
  readonly mainNav: Locator;
  readonly embedSection: Locator;
  readonly paymentIframe: FrameLocator;
  readonly analyticsIframe: FrameLocator;

  constructor(page: Page) {
    this.page = page;
    this.mainNav = page.getByRole('navigation', { name: 'Main' });
    this.embedSection = page.getByTestId('embedded-widgets');
    this.paymentIframe = page.frameLocator('[data-testid="payment-iframe"]');
    this.analyticsIframe = page.frameLocator('[data-testid="analytics-iframe"]');
  }

  async goto() {
    await this.page.goto('/dashboard');
  }

  async openPaymentWidget() {
    await this.embedSection.scrollIntoViewIfNeeded();
    // Switch context into the iframe for interactions
    return this.paymentIframe;
  }
}
