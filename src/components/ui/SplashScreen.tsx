import { motion } from 'framer-motion';

export function SplashScreen() {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#09090B] text-white"
    >
      <div className="relative flex flex-col items-center">
        <div className="pointer-events-none absolute -inset-16 rounded-full bg-[#A3E635]/15 blur-3xl" />
        <motion.img
          src="/icon-192.png"
          alt="LEVEL UP"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          className="relative h-24 w-24 rounded-3xl shadow-glow"
        />
        <motion.h1
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.14 }}
          className="mt-5 text-2xl font-extrabold tracking-[0.14em]"
        >
          LEVEL <span className="text-[#A3E635]">UP</span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.25 }}
          className="mt-1.5 text-xs font-medium tracking-wide text-zinc-400"
        >
          1% better every single day
        </motion.p>
      </div>
    </motion.div>
  );
}
