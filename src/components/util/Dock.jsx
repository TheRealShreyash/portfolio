import { useEffect, useRef } from "react";

const clamp = (val, min, max) => Math.min(max, Math.max(min, val));

/**
 * Spring-animated proximity dock inspired by React Bits Dock.
 * Keeps bare icon styling by default while providing smooth wave magnification.
 */
const Dock = ({
  items = [],
  className = "",
  baseItemSize = 24,
  magnification = 36,
  distance = 130,
  gap = 20,
  bounce = true,
  tiles = false,
  showLabels = false,
  glowColor = "rgba(168, 85, 247, 0.85)",
}) => {
  const containerRef = useRef(null);
  const slotRefs = useRef([]);
  const iconRefs = useRef([]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || items.length === 0) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const count = items.length;
    const sizes = new Array(count).fill(baseItemSize);
    const velocities = new Array(count).fill(0);
    const targets = new Array(count).fill(baseItemSize);

    let rafId = null;
    let lastTime = 0;
    let touchResetTimer = null;

    const stiffness = bounce ? 260 : 220;
    const damping = bounce ? 21 : 28;
    const scaleRange = Math.max(1, magnification - baseItemSize);

    const applyFrame = () => {
      for (let i = 0; i < count; i++) {
        const size = sizes[i];
        const progress = clamp((size - baseItemSize) / scaleRange, 0, 1.25);
        const scale = size / baseItemSize;

        const slot = slotRefs.current[i];
        if (slot) {
          slot.style.width = `${size.toFixed(2)}px`;
        }

        const iconEl = iconRefs.current[i];
        if (iconEl) {
          const lift = progress * 3;
          iconEl.style.transform = `translate3d(0, ${(-lift).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
          iconEl.style.filter =
            progress > 0.02
              ? `drop-shadow(0 0 ${(progress * 8).toFixed(2)}px ${glowColor})`
              : "none";
        }
      }
    };

    applyFrame();

    const step = (now) => {
      const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.032) : 0.016;
      lastTime = now;

      let moving = false;

      for (let i = 0; i < count; i++) {
        const target = targets[i];
        if (prefersReducedMotion) {
          sizes[i] = target;
          velocities[i] = 0;
          continue;
        }

        const accel = stiffness * (target - sizes[i]) - damping * velocities[i];
        velocities[i] += accel * dt;
        sizes[i] += velocities[i] * dt;

        if (
          Math.abs(target - sizes[i]) > 0.04 ||
          Math.abs(velocities[i]) > 0.04
        ) {
          moving = true;
        } else {
          sizes[i] = target;
          velocities[i] = 0;
        }
      }

      applyFrame();

      if (moving) {
        rafId = requestAnimationFrame(step);
      } else {
        rafId = null;
        lastTime = 0;
      }
    };

    const startLoop = () => {
      if (rafId === null) {
        lastTime = 0;
        rafId = requestAnimationFrame(step);
      }
    };

    const clearActiveTouch = () => {
      for (let i = 0; i < count; i++) {
        const slot = slotRefs.current[i];
        if (slot) delete slot.dataset.active;
      }
    };

    const resetTargets = () => {
      clearActiveTouch();
      for (let i = 0; i < count; i++) {
        targets[i] = baseItemSize;
      }
      startLoop();
    };

    const updateTargetsFromX = (clientX, markNearestActive = false) => {
      const rect = container.getBoundingClientRect();
      const containerCenter = rect.left + rect.width / 2;
      const totalRestWidth =
        count * baseItemSize + Math.max(0, count - 1) * gap;
      const startX = containerCenter - totalRestWidth / 2;

      let nearestIdx = -1;
      let nearestDist = Infinity;

      for (let i = 0; i < count; i++) {
        const itemCenterX =
          startX + i * (baseItemSize + gap) + baseItemSize / 2;
        const dist = Math.abs(clientX - itemCenterX);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestIdx = i;
        }
        const proximity = distance > 0 ? clamp(1 - dist / distance, 0, 1) : 0;
        const curve = 0.5 - 0.5 * Math.cos(Math.PI * proximity);
        targets[i] = baseItemSize + (magnification - baseItemSize) * curve;
      }

      if (markNearestActive) {
        const hitThreshold = (baseItemSize + gap) * 0.65;
        for (let i = 0; i < count; i++) {
          const slot = slotRefs.current[i];
          if (!slot) continue;
          if (i === nearestIdx && nearestDist <= hitThreshold) {
            slot.dataset.active = "true";
          } else {
            delete slot.dataset.active;
          }
        }
      }

      startLoop();
    };

    const handleMouseMove = (e) => {
      updateTargetsFromX(e.clientX);
    };

    const handleMouseLeave = () => {
      resetTargets();
    };

    const handleTouch = (e) => {
      if (touchResetTimer) {
        clearTimeout(touchResetTimer);
        touchResetTimer = null;
      }
      const touch = e.touches[0];
      if (touch) {
        updateTargetsFromX(touch.clientX, true);
      }
    };

    const handleTouchEnd = () => {
      if (touchResetTimer) clearTimeout(touchResetTimer);
      touchResetTimer = setTimeout(() => {
        touchResetTimer = null;
        resetTargets();
      }, 280);
    };

    const handleFocus = (index) => {
      for (let i = 0; i < count; i++) {
        targets[i] = i === index ? magnification : baseItemSize;
      }
      startLoop();
    };

    container.addEventListener("mousemove", handleMouseMove, { passive: true });
    container.addEventListener("mouseleave", handleMouseLeave);
    container.addEventListener("touchstart", handleTouch, { passive: true });
    container.addEventListener("touchmove", handleTouch, { passive: true });
    container.addEventListener("touchend", handleTouchEnd, { passive: true });
    container.addEventListener("touchcancel", handleTouchEnd, {
      passive: true,
    });

    const slotCleanups = slotRefs.current.map((slot, index) => {
      if (!slot) return null;
      const onFocus = () => handleFocus(index);
      const onBlur = () => resetTargets();
      slot.addEventListener("focus", onFocus);
      slot.addEventListener("blur", onBlur);
      return () => {
        slot.removeEventListener("focus", onFocus);
        slot.removeEventListener("blur", onBlur);
      };
    });

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (touchResetTimer) clearTimeout(touchResetTimer);
      container.removeEventListener("mousemove", handleMouseMove);
      container.removeEventListener("mouseleave", handleMouseLeave);
      container.removeEventListener("touchstart", handleTouch);
      container.removeEventListener("touchmove", handleTouch);
      container.removeEventListener("touchend", handleTouchEnd);
      container.removeEventListener("touchcancel", handleTouchEnd);
      slotCleanups.forEach((cleanup) => cleanup?.());
    };
  }, [
    items.length,
    baseItemSize,
    magnification,
    distance,
    gap,
    bounce,
    glowColor,
  ]);

  return (
    <div
      ref={containerRef}
      className={`inline-flex items-end w-fit ${className}`}
      style={{ gap: `${gap}px`, height: `${baseItemSize}px` }}
    >
      {items.map((item, index) => {
        const Tag = item.href ? "a" : "button";
        const tagProps = item.href
          ? {
              href: item.href,
              target: "_blank",
              rel: "noopener noreferrer",
            }
          : {
              type: "button",
              onClick: item.onClick,
            };

        return (
          <Tag
            key={item.label || index}
            ref={(el) => {
              slotRefs.current[index] = el;
            }}
            aria-label={item.label}
            {...tagProps}
            style={{
              width: `${baseItemSize}px`,
              height: `${baseItemSize}px`,
            }}
            className={`group/item relative inline-flex items-center justify-center shrink-0 cursor-default focus:outline-none ${
              tiles
                ? "rounded-lg bg-[#1A1A1A] border border-[#262626]"
                : ""
            }`}
          >
            {showLabels && item.label && (
              <span
                className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-[#262626] bg-[#141414] px-2 py-0.5 text-[10px] font-mono text-[#d4d4d4] shadow-md opacity-0 translate-y-1 transition-all duration-200 ease-out group-hover/item:opacity-100 group-hover/item:translate-y-0 group-focus-visible/item:opacity-100 group-focus-visible/item:translate-y-0 group-data-[active=true]/item:opacity-100 group-data-[active=true]/item:translate-y-0"
              >
                {item.label}
              </span>
            )}
            <span
              ref={(el) => {
                iconRefs.current[index] = el;
              }}
              style={{
                width: `${baseItemSize}px`,
                height: `${baseItemSize}px`,
                transformOrigin: "center bottom",
                willChange: "transform",
              }}
              className="inline-flex items-center justify-center"
            >
              {item.icon}
            </span>
          </Tag>
        );
      })}
    </div>
  );
};

export default Dock;
