import { describe, expect, test } from 'bun:test';
import { anchorFor, isAdAddress, isBannerShape, leavesSite, namesAnAd, spotsFrom } from '../src/offer.js';

describe('the name of an advert', () => {
  test('whole words of an id or a class', () => {
    for (const name of [
      'ad', 'ads', 'ad-container', 'top_ads', 'adBanner', 'adsbygoogle', 'sponsored-post',
      'google_ads_iframe_1', 'div-gpt-ad-123-0', 'yandex_rtb_R-A-1', 'adfox_1234',
    ]) {
      expect(`${name}: ${namesAnAd(name)}`).toBe(`${name}: true`);
    }
  });

  test('not a part of another word, and not a word about adverts', () => {
    for (const name of [
      'add', 'header', 'shadow', 'loading', 'reader', 'gradient', 'download', 'badge', 'adult', 'upload-address',
      'no-ads', 'has-ad', 'withAds', 'without_ads', 'banner', 'page',
    ]) {
      expect(`${name}: ${namesAnAd(name)}`).toBe(`${name}: false`);
    }
  });
});

describe('where an advert leads and what shape it is', () => {
  test('a network and its subdomains, and nothing that only ends alike', () => {
    expect(isAdAddress('https://ad.doubleclick.net/x')).toBe(true);
    expect(isAdAddress('https://an.yandex.ru/count/1')).toBe(true);
    expect(isAdAddress('https://yandex.ru/images')).toBe(false);
    expect(isAdAddress('https://notdoubleclick.net/')).toBe(false);
    expect(isAdAddress('')).toBe(false);
  });

  test('standard units and long strips, not pages or webtoons', () => {
    expect(isBannerShape(300, 250)).toBe(true);
    expect(isBannerShape(320.4, 50)).toBe(true);
    expect(isBannerShape(360, 100)).toBe(true);
    expect(isBannerShape(360, 540)).toBe(false);
    expect(isBannerShape(360, 5000)).toBe(false);
    expect(isBannerShape(0, 0)).toBe(false);
  });

  test('a link out of the site, and not one to its own subdomain', () => {
    const page = 'https://www.example.com/read';
    expect(leavesSite('https://casino.example.org/', page)).toBe(true);
    expect(leavesSite('https://img.example.com/a', page)).toBe(false);
    expect(leavesSite('/next', page)).toBe(false);
    expect(leavesSite('javascript:void 0', page)).toBe(false);
    expect(leavesSite('https://b.co.uk/', 'https://a.co.uk/')).toBe(true);
    expect(leavesSite('not a url', 'about:blank')).toBe(false);
  });
});

describe('where on the picture', () => {
  test('the corner asked for first, every corner once, then down its side', () => {
    for (const corner of ['tr', 'tl', 'br', 'bl'] as const) {
      const spots = spotsFrom(corner);
      expect(spots[0]).toEqual({ corner, along: 0 });
      expect(spots.slice(0, 4).map((s) => s.corner).sort()).toEqual(['bl', 'br', 'tl', 'tr']);
      expect(spots.slice(4).every((s) => s.corner === corner && s.along > 0 && s.along < 1)).toBe(true);
    }
  });

  test('part of the way along is measured from the corner, and stays in the picture', () => {
    const part = { left: 10, top: 100, width: 300, height: 400 };
    expect(anchorFor({ corner: 'tr', along: 0.25 }, part)).toEqual({ left: 10, top: 200, width: 300, height: 300 });
    expect(anchorFor({ corner: 'bl', along: 0.25 }, part)).toEqual({ left: 10, top: 100, width: 300, height: 300 });
    expect(anchorFor({ corner: 'tr', along: 0 }, part)).toEqual(part);
  });

  test('a DOMRect will do, whose sides are getters on its prototype', () => {
    class Box {
      get left() { return 10; }
      get top() { return 20; }
      get width() { return 300; }
      get height() { return 400; }
    }
    expect(anchorFor({ corner: 'tr', along: 0 }, new Box())).toEqual({ left: 10, top: 20, width: 300, height: 400 });
  });
});
