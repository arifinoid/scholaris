import { Platform, Share } from 'react-native';

import { buildScholarshipShareUrl, shareScholarship } from '../src/utils/share';

describe('buildScholarshipShareUrl', () => {
  afterEach(() => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    delete (globalThis as { window?: unknown }).window;
  });

  it('builds an origin-based URL on web', () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    (globalThis as { window?: unknown }).window = {
      location: { origin: 'https://scholaris.example' },
    };

    expect(buildScholarshipShareUrl('gks-undergraduate')).toBe(
      'https://scholaris.example/scholarships/gks-undergraduate',
    );
  });

  it('uses the official source URL on native when present', () => {
    jest.replaceProperty(Platform, 'OS', 'ios');

    expect(buildScholarshipShareUrl('gks-undergraduate', 'https://example.com/gks')).toBe(
      'https://example.com/gks',
    );
  });

  it('falls back to the scholaris:// deep link on native', () => {
    jest.replaceProperty(Platform, 'OS', 'ios');

    expect(buildScholarshipShareUrl('gks-undergraduate')).toBe(
      'scholaris://scholarships/gks-undergraduate',
    );
  });
});

describe('shareScholarship', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.replaceProperty(Platform, 'OS', 'ios');
    delete (globalThis as { window?: unknown }).window;
  });

  it('shares the scholarship name and URL', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const shareSpy = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });

    await shareScholarship({
      slug: 'gks-undergraduate',
      name: 'Global Korea Scholarship',
      url: 'https://example.com/gks',
    });

    expect(shareSpy).toHaveBeenCalledWith({
      title: 'Global Korea Scholarship',
      message: 'Global Korea Scholarship\nhttps://example.com/gks',
    });
  });

  it('shares the web page URL on web', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    (globalThis as { window?: unknown }).window = {
      location: { origin: 'https://scholaris.example' },
    };
    const shareSpy = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });

    await shareScholarship({
      slug: 'gks-undergraduate',
      name: 'Global Korea Scholarship',
      url: 'https://example.com/gks',
    });

    expect(shareSpy).toHaveBeenCalledWith({
      title: 'Global Korea Scholarship',
      message: 'Global Korea Scholarship\nhttps://scholaris.example/scholarships/gks-undergraduate',
    });
  });
});
