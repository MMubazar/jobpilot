"use client";

import { motion } from "motion/react";
import { Fragment } from "react";

/**
 * Headline that rises word by word out of a soft blur, like a trail coming into focus.
 * Each word is clipped by its own line box, so the rise reads as type surfacing.
 */
export function RevealWords({ text, delay = 0 }: { text: string; delay?: number }) {
  const words = text.split(" ");
  return (
    <span aria-label={text}>
      {words.map((word, i) => (
        <Fragment key={i}>
          <span aria-hidden="true" className="inline-block overflow-hidden pb-[0.08em] align-bottom">
            <motion.span
              className="inline-block"
              initial={{ y: "105%", opacity: 0, filter: "blur(6px)" }}
              animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }}
              transition={{ type: "spring", bounce: 0.15, duration: 0.8, delay: delay + i * 0.07 }}
            >
              {word}
            </motion.span>
          </span>
          {i < words.length - 1 && " "}
        </Fragment>
      ))}
    </span>
  );
}
