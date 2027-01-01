import p1 from './assets/p1.jpg';
import p2 from './assets/p2.jpg';
import p3 from './assets/p3.jpg';
import p4 from './assets/p4.jpg';
import p5 from './assets/p5.jpg';
import p6 from './assets/p6.jpg';
import p7 from './assets/p7.jpg';
import p8 from './assets/p8.jpg';
import p9 from './assets/p9.jpg';

export const IMAGES = { p1, p2, p3, p4, p5, p6, p7, p8, p9 };

export function preloadImages() {
  return Promise.all(
    Object.entries(IMAGES).map(
      ([key, src]) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve([key, img]);
          img.onerror = () => resolve([key, img]);
          img.src = src;
        }),
    ),
  ).then((entries) => Object.fromEntries(entries));
}
