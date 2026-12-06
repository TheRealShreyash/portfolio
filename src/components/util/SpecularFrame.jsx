import { useEffect, useRef } from "react";

const clamp = (val, min, max) => Math.min(max, Math.max(min, val));

/**
 * Interactive specular rim-light wrapper inspired by React Bits SpecularButton.
 * Tracks cursor angle & proximity via rAF without triggering React re-renders.
 */
const SpecularFrame = ({
  children,
  className = "",
  radius = 6,
  tint = "#ffffff",
  tintOpacity = 0.04,
  lineColor = "#ffffff",
  baseColor = "#525252",
  intensity = 1,
  idleIntensity = 0.35,
  shineSize = 10,
  shineFade = 34,
  thickness = 1.2,
  glow = 1,
  followMouse = true,
  proximity = 250,
}) => {
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let rafId = null;
    let currentAngle = -45;
    let targetAngle = -45;
    let currentIntensity = idleIntensity;
    let targetIntensity = idleIntensity;
    let currentGlowX = 50;
    let currentGlowY = 50;
    let targetGlowX = 50;
    let targetGlowY = 50;

    const applyStyles = () => {
      el.style.setProperty("--spec-angle", `${currentAngle.toFixed(2)}deg`);
      el.style.setProperty("--spec-intensity", currentIntensity.toFixed(3));
      el.style.setProperty("--spec-x", `${currentGlowX.toFixed(1)}%`);
      el.style.setProperty("--spec-y", `${currentGlowY.toFixed(1)}%`);
    };

    applyStyles();

    if (!followMouse) return undefined;

    const tick = () => {
      // Shortest-path angular interpolation across the 0/360 boundary
      const angleDiff = ((targetAngle - currentAngle + 540) % 360) - 180;
      currentAngle += angleDiff * 0.16;
      currentIntensity += (targetIntensity - currentIntensity) * 0.14;
      currentGlowX += (targetGlowX - currentGlowX) * 0.14;
      currentGlowY += (targetGlowY - currentGlowY) * 0.14;

      applyStyles();

      const settled =
        Math.abs(angleDiff) < 0.05 &&
        Math.abs(targetIntensity - currentIntensity) < 0.002 &&
        Math.abs(targetGlowX - currentGlowX) < 0.1 &&
        Math.abs(targetGlowY - currentGlowY) < 0.1;

      if (!settled) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentAngle = targetAngle;
        currentIntensity = targetIntensity;
        currentGlowX = targetGlowX;
        currentGlowY = targetGlowY;
        applyStyles();
        rafId = null;
      }
    };

    const scheduleTick = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const handleMouseMove = (e) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const dx = Math.max(rect.left - e.clientX, 0, e.clientX - rect.right);
      const dy = Math.max(rect.top - e.clientY, 0, e.clientY - rect.bottom);
      const dist = Math.hypot(dx, dy);

      if (dist <= proximity) {
        const factor = proximity > 0 ? clamp(1 - dist / proximity, 0, 1) : 1;
        targetIntensity = idleIntensity + (intensity - idleIntensity) * factor;

        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        // 0deg in CSS conic-gradient points up (12 o'clock)
        targetAngle =
          (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI + 90;

        targetGlowX = clamp(((e.clientX - rect.left) / rect.width) * 100, 0, 100);
        targetGlowY = clamp(((e.clientY - rect.top) / rect.height) * 100, 0, 100);
      } else {
        targetIntensity = idleIntensity;
      }

      scheduleTick();
    };

    const handleMouseLeave = () => {
      targetIntensity = idleIntensity;
      scheduleTick();
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [followMouse, idleIntensity, intensity, proximity]);

  const halfSpan = shineSize + shineFade;
  const shineGradient = `conic-gradient(from calc(var(--spec-angle, -45deg) - ${halfSpan}deg) at 50% 50%, transparent 0deg, ${lineColor} ${shineFade}deg, ${lineColor} ${shineFade + shineSize * 2}deg, transparent ${halfSpan * 2}deg, transparent 360deg)`;

  return (
    <div
      ref={containerRef}
      style={{
        "--spec-radius": `${radius}px`,
        "--spec-thickness": `${thickness}px`,
        borderRadius: `${radius}px`,
      }}
      className={`relative ${className}`}
    >
      {/* Tight specular rim glow strictly along the lit arc */}
      {glow > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[1px] z-0 blur-[4px]"
          style={{
            borderRadius: `${radius + 1}px`,
            background: shineGradient,
            opacity: `calc(var(--spec-intensity, ${idleIntensity}) * ${clamp(glow * 0.55, 0, 1)})`,
          }}
        />
      )}

      {/* Content */}
      <div
        className="relative z-10 w-full h-full overflow-hidden"
        style={{ borderRadius: `${radius}px` }}
      >
        {children}

        {/* Subtle interactive glass tint */}
        {tintOpacity > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at var(--spec-x, 50%) var(--spec-y, 50%), ${tint}, transparent 65%)`,
              opacity: `calc(var(--spec-intensity, ${idleIntensity}) * ${tintOpacity * 2.5})`,
            }}
          />
        )}
      </div>

      {/* Crisp base border */}
      <div
        aria-hidden="true"
        className="specular-ring pointer-events-none absolute inset-0 z-20"
        style={{ background: baseColor }}
      />

      {/* Specular white highlight arc masked to the exact border thickness */}
      <div
        aria-hidden="true"
        className="specular-ring pointer-events-none absolute inset-0 z-20"
        style={{
          background: shineGradient,
          opacity: `var(--spec-intensity, ${idleIntensity})`,
        }}
      />
    </div>
  );
};

export default SpecularFrame;
