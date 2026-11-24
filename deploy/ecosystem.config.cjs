// PM2 process file:  pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup
// One process ("fork" mode). The PDF split currently runs inside this process and its
// "is a split running" check is per process, so do NOT switch to cluster mode until the split
// has been moved to its own worker (audit issue P1-08).
module.exports = {
  apps: [
    {
      name: "beprc-newsletter",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000 -H 127.0.0.1",
      exec_mode: "fork",
      instances: 1,
      env: { NODE_ENV: "production" },
      max_memory_restart: "900M",
      kill_timeout: 10000,
      time: true,
    },
  ],
};
