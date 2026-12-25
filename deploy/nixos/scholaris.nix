{
  config,
  lib,
  pkgs,
  ...
}:
let
  cfg = config.services.scholaris;

  # Release directory written by the deploy job over ssh (same pattern as the
  # other VPS apps: releases/<sha> + a `current` symlink). The Nix module never
  # builds the Go binary; CI produces it and the deploy job uploads it.
  appRoot = "/srv/scholaris";

  # Persistent state that must survive releases: uploads and logs live under
  # /var/lib/scholaris, which is 0750 scholaris.
  dataDir = "/var/lib/scholaris";

  # MinIO runs as the minio system user, which cannot traverse the 0750
  # service home, so its data gets a directory of its own. The minio module
  # creates it (and the parent) with the minio user as owner.
  minioDir = "/var/lib/minio/scholaris";

  # nginx drops every parent add_header as soon as a location defines its own,
  # so each location repeats the security headers.
  securityHeaders = ''
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
  '';
in
{
  options.services.scholaris = {
    enable = lib.mkEnableOption "Scholaris API, queue worker, and scheduler";

    domain = lib.mkOption {
      type = lib.types.str;
      default = "scholaris.example";
      description = "Public domain used by nginx and ACME.";
    };

    port = lib.mkOption {
      type = lib.types.port;
      default = 8080;
      description = "Local port the API listens on (behind nginx).";
    };

    adminEmail = lib.mkOption {
      type = lib.types.str;
      default = "admin@example.com";
      description = "ACME contact email for TLS certificates.";
    };

    # Postgres and MinIO are declared here so a staging host can be brought up
    # from this module alone. On the shared VPS, set these to false if the
    # services are already managed by another module.
    enablePostgres = lib.mkOption {
      type = lib.types.bool;
      default = true;
      description = "Manage a local PostgreSQL 17 instance for Scholaris.";
    };

    enableMinio = lib.mkOption {
      type = lib.types.bool;
      default = true;
      description = "Manage a local MinIO instance for document storage.";
    };

    # Where user documents live. "minio" manages a local MinIO service, which
    # is what self-hosted staging uses; "r2" points at a Cloudflare R2 bucket
    # for production. Both are S3-compatible, so the application code is the
    # same and only the endpoint, region and credentials differ.
    storageProvider = lib.mkOption {
      type = lib.types.enum [ "minio" "r2" ];
      default = "minio";
      description = "Object storage backend for user documents.";
    };

    r2AccountID = lib.mkOption {
      type = lib.types.str;
      default = "";
      description = "Cloudflare account id, used to build the R2 S3 endpoint.";
    };

    r2Bucket = lib.mkOption {
      type = lib.types.str;
      default = "scholaris";
      description = "Cloudflare R2 bucket for user documents.";
    };

    minioBucket = lib.mkOption {
      type = lib.types.str;
      default = "scholaris";
      description = "MinIO bucket for user documents. Created on first boot.";
    };

    # Binary path inside the release directory. The deploy job must place the
    # built executable here.
    binary = lib.mkOption {
      type = lib.types.str;
      default = "${appRoot}/current/scholaris";
      description = "Path to the Scholaris executable.";
    };

    # Directory nginx serves the react-native-web export from. The deploy job
    # copies `apps/mobile/dist` here (see deploy/README.md). /api/ and /up stay
    # proxied to the API, so the web app and the API share one origin.
    #
    # This lives next to the release, not under `dataDir`: dataDir is 0750
    # scholaris, which the nginx user cannot traverse, so a web root there
    # makes every request fail with permission denied.
    webRoot = lib.mkOption {
      type = lib.types.str;
      default = "${appRoot}/web";
      description = "Directory holding the static web export.";
    };

    # Expo Push needs no credential, so it is on by default. Set to false to
    # deliver push reminders as in-app notifications instead.
    pushEnabled = lib.mkOption {
      type = lib.types.bool;
      default = true;
      description = "Whether reminders are sent through Expo Push.";
    };
  };

  config = lib.mkIf cfg.enable {
    # ---- PostgreSQL -------------------------------------------------------
    services.postgresql = lib.mkIf cfg.enablePostgres {
      enable = true;
      package = pkgs.postgresql_17;
      # enableTCPIP stays at its default (false): Postgres then listens on
      # localhost only, which is all the local services need.
      ensureDatabases = [ "scholaris" ];
      ensureUsers = [
        {
          name = "scholaris";
          # Own the database so migrations can create tables in `public`.
          ensureDBOwnership = true;
        }
      ];
      # Loopback-only trust keeps the local deploy simple (no password hash to
      # generate at eval time). Tighten to md5/scram and set the role password
      # via ensureUsers.ensureClauses.password if this host is shared.
      authentication = lib.mkForce ''
        local all all peer
        host all all 127.0.0.1/32 trust
        host all all ::1/128 trust
      '';
    };

    # ---- MinIO (S3-compatible document storage) ---------------------------
    services.minio = lib.mkIf (cfg.enableMinio && cfg.storageProvider == "minio") {
      enable = true;
      rootCredentialsFile = config.sops.secrets."scholaris-minio-root".path;
      listenAddress = "127.0.0.1:9000";
      consoleAddress = "127.0.0.1:9001";
      dataDir = [ minioDir ];
    };

    # MinIO reads MINIO_ROOT_USER / MINIO_ROOT_PASSWORD from this file. systemd
    # reads an EnvironmentFile as root before dropping to the minio user, so a
    # root-only file under the service home is fine.
    sops.secrets."scholaris-minio-root" = lib.mkIf (cfg.enableMinio && cfg.storageProvider == "minio") {
      path = "${dataDir}/minio-root.env";
      mode = "0400";
      restartUnits = [ "minio.service" ];
    };

    # The S3 disk writes into an existing bucket; it does not create one. Run
    # this once MinIO is up, and again on every boot: `--ignore-existing` makes
    # it a no-op, so a rebuild never fails because the bucket is already there.
    systemd.services.scholaris-minio-init = lib.mkIf (cfg.enableMinio && cfg.storageProvider == "minio") {
      description = "Create the Scholaris document bucket in MinIO";
      after = [ "minio.service" ];
      requires = [ "minio.service" ];
      wantedBy = [ "multi-user.target" ];
      unitConfig.ConditionPathExists = config.sops.secrets."scholaris-minio-root".path;
      serviceConfig = {
        Type = "oneshot";
        EnvironmentFile = config.sops.secrets."scholaris-minio-root".path;
        # mc shells out to `getent` to find its config directory, and systemd
        # gives a unit a minimal PATH that does not include the system profile
        # (where getent lives), so set both HOME and PATH explicitly.
        Environment = "HOME=${dataDir} PATH=/run/current-system/sw/bin:/usr/bin:/bin";
        ExecStart = pkgs.writeShellScript "scholaris-minio-init" ''
          set -euo pipefail
          mc=${pkgs.minio-client}/bin/mc
          "$mc" alias set scholaris-local http://127.0.0.1:9000 \
            "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null
          # MinIO can take a few seconds to accept connections after the unit
          # starts, so retry before deciding the boot failed.
          for _ in $(seq 1 30); do
            if "$mc" mb --ignore-existing "scholaris-local/${cfg.minioBucket}"; then
              exit 0
            fi
            sleep 2
          done
          exit 1
        '';
      };
    };

    # ---- Environment / secrets -------------------------------------------
    # Rendered at activation from sops; the services read this file. Credentials
    # never sit in a hand-edited /etc file or the Nix store.
    sops.templates."scholaris-env" = {
      path = "/etc/scholaris.env";
      mode = "0400";
      restartUnits = [
        "scholaris-api.service"
        "scholaris-queue.service"
      ];
      content = ''
        APP_NAME=Scholaris
        APP_ENV=production
        APP_KEY=${config.sops.placeholder."scholaris/app_key"}
        APP_URL=https://${cfg.domain}

        DATABASE_URL=postgres://scholaris:${config.sops.placeholder."scholaris/db_password"}@127.0.0.1:5432/scholaris

        QUEUE_CONNECTION=database
        CACHE_STORE=database

        FILESYSTEM_DISK=s3
        ${if cfg.storageProvider == "r2" then ''
          # Cloudflare R2. The same s3_access_key / s3_secret_key secrets
          # carry the R2 API token, so switching providers needs no new
          # secrets — only the options above and a bucket.
          AWS_ENDPOINT=https://${cfg.r2AccountID}.r2.cloudflarestorage.com
          AWS_BUCKET=${cfg.r2Bucket}
          AWS_ACCESS_KEY_ID=${config.sops.placeholder."scholaris/s3_access_key"}
          AWS_SECRET_ACCESS_KEY=${config.sops.placeholder."scholaris/s3_secret_key"}
          AWS_DEFAULT_REGION=auto
        '' else ''
          AWS_ENDPOINT=http://127.0.0.1:9000
          AWS_BUCKET=${cfg.minioBucket}
          AWS_ACCESS_KEY_ID=${config.sops.placeholder."scholaris/s3_access_key"}
          AWS_SECRET_ACCESS_KEY=${config.sops.placeholder."scholaris/s3_secret_key"}
          AWS_DEFAULT_REGION=us-east-1
          AWS_USE_PATH_STYLE_ENDPOINT=true
        ''}

        MAIL_MAILER=resend
        MAIL_FROM_ADDRESS=no-reply@${cfg.domain}
        MAIL_FROM_NAME=Scholaris
        RESEND_API_KEY=${config.sops.placeholder."scholaris/resend_api_key"}

        GOOGLE_CLIENT_ID=${config.sops.placeholder."scholaris/google_client_id"}
        GOOGLE_CLIENT_SECRET=${config.sops.placeholder."scholaris/google_client_secret"}
        # Social login lives in the web middleware group, so the callback is at
        # /auth/google/callback, not under the /api/v1 prefix.
        GOOGLE_REDIRECT_URI=https://${cfg.domain}/auth/google/callback
        APP_WEB_URL=https://${cfg.domain}

        SERVICE_TOKEN=${config.sops.placeholder."scholaris/service_token"}
        EXPO_PUSH_ENABLED=${lib.boolToString cfg.pushEnabled}
        VAPID_PUBLIC_KEY=${config.sops.placeholder."scholaris/vapid_public_key"}
        VAPID_PRIVATE_KEY=${config.sops.placeholder."scholaris/vapid_private_key"}
        VAPID_SUBJECT=${config.sops.placeholder."scholaris/vapid_subject"}

        # The seed catalog lives in the release's data/ directory (the deploy
        # job uploads it next to the binary), so db:seed resolves it without a
        # path baked into the image.
        SCHOLARIS_SEED_PATH=${appRoot}/current/data/scholarships.seed.json
        SCHOLARIS_DETAILS_SEED_PATH=${appRoot}/current/data/scholarship-details.seed.json
      '';
    };

    # ---- nginx + TLS ------------------------------------------------------
    services.nginx = {
      enable = true;
      recommendedProxySettings = true;
      recommendedTlsSettings = true;
      recommendedGzipSettings = true;

      virtualHosts.${cfg.domain} = {
        serverName = cfg.domain;
        forceSSL = true;
        enableACME = true;

        # The API lives under /api, plus the /up health check. Everything else
        # is the react-native-web export, served with an SPA fallback so deep
        # links such as /scholarships/<slug> resolve to index.html.
        locations."/api/" = {
          proxyPass = "http://127.0.0.1:${toString cfg.port}";
          proxyWebsockets = true;
          extraConfig = securityHeaders;
        };
        locations."/up" = {
          proxyPass = "http://127.0.0.1:${toString cfg.port}";
          extraConfig = securityHeaders;
        };
        # Google login lives in the web middleware group, so its paths are not
        # under /api. Proxy only /auth/google: the SPA serves its own
        # /auth/callback route, which must not be captured here.
        locations."/auth/google" = {
          proxyPass = "http://127.0.0.1:${toString cfg.port}";
          extraConfig = securityHeaders;
        };
        locations."~ ^/_expo/" = {
          root = cfg.webRoot;
          extraConfig = securityHeaders + ''
            add_header Cache-Control "public, max-age=31536000, immutable" always;
          '';
        };
        # Exact match so the SPA fallback can never shadow the worker, and
        # no-cache so a deploy is never hidden behind a stale cached worker.
        locations."= /service-worker.js" = {
          root = cfg.webRoot;
          extraConfig = securityHeaders + ''
            add_header Service-Worker-Allowed "/" always;
            add_header Cache-Control "no-cache" always;
          '';
        };
        locations."/" = {
          root = cfg.webRoot;
          extraConfig = securityHeaders + ''
            try_files $uri $uri/ /index.html;
          '';
        };
      };
    };

    security.acme = {
      acceptTerms = true;
      certs.${cfg.domain} = {
        email = cfg.adminEmail;
        domain = cfg.domain;
      };
    };

    # ---- System user ------------------------------------------------------
    users.users.scholaris = {
      isSystemUser = true;
      group = "scholaris";
      home = dataDir;
      description = "Scholaris service user";
    };
    users.groups.scholaris = { };

    # ---- API --------------------------------------------------------------
    systemd.services.scholaris-api = {
      description = "Scholaris API (Laravel for Go)";
      after = [
        "network.target"
        "postgresql.service"
      ];
      wantedBy = [ "multi-user.target" ];
      unitConfig.ConditionPathExists = cfg.binary;
      environment = {
        HOME = dataDir;
        # The framework listens on 127.0.0.1:8000 unless told otherwise, while
        # nginx proxies to `port`; without this the API and the vhost disagree.
        SERVER_HOST = "127.0.0.1";
        SERVER_PORT = toString cfg.port;
        SSL_CERT_FILE = "/etc/ssl/certs/ca-certificates.crt";
        SSL_CERT_DIR = "/etc/ssl/certs";
      };
      serviceConfig = {
        WorkingDirectory = dataDir;
        EnvironmentFile = "/etc/scholaris.env";
        ExecStart = "${cfg.binary}";
        Restart = "on-failure";
        RestartSec = 5;

        User = "scholaris";
        Group = "scholaris";
        NoNewPrivileges = true;
        ProtectSystem = "strict";
        ProtectHome = true;
        PrivateTmp = true;
        PrivateDevices = true;
        ProtectKernelTunables = true;
        ProtectControlGroups = true;
        RestrictSUIDSGID = true;
        LockPersonality = true;
        RestrictAddressFamilies = [
          "AF_UNIX"
          "AF_INET"
          "AF_INET6"
        ];
        ReadWritePaths = [ dataDir ];
      };
    };

    # ---- Queue worker -----------------------------------------------------
    systemd.services.scholaris-queue = {
      description = "Scholaris queue worker (reminders, mail)";
      after = [
        "network.target"
        "postgresql.service"
      ];
      wantedBy = [ "multi-user.target" ];
      unitConfig.ConditionPathExists = cfg.binary;
      environment = {
        HOME = dataDir;
        SSL_CERT_FILE = "/etc/ssl/certs/ca-certificates.crt";
        SSL_CERT_DIR = "/etc/ssl/certs";
      };
      serviceConfig = {
        WorkingDirectory = dataDir;
        EnvironmentFile = "/etc/scholaris.env";
        ExecStart = "${cfg.binary} queue:work";
        Restart = "on-failure";
        RestartSec = 5;

        User = "scholaris";
        Group = "scholaris";
        NoNewPrivileges = true;
        ProtectSystem = "strict";
        ProtectHome = true;
        PrivateTmp = true;
        PrivateDevices = true;
        ProtectKernelTunables = true;
        ProtectControlGroups = true;
        RestrictSUIDSGID = true;
        LockPersonality = true;
        RestrictAddressFamilies = [
          "AF_UNIX"
          "AF_INET"
          "AF_INET6"
        ];
        ReadWritePaths = [ dataDir ];
      };
    };

    # ---- Scheduler (every minute) -----------------------------------------
    systemd.services.scholaris-scheduler = {
      description = "Scholaris scheduler";
      after = [
        "network.target"
        "postgresql.service"
      ];
      unitConfig.ConditionPathExists = cfg.binary;
      environment.HOME = dataDir;
      serviceConfig = {
        Type = "oneshot";
        WorkingDirectory = dataDir;
        EnvironmentFile = "/etc/scholaris.env";
        ExecStart = "${cfg.binary} schedule:run";

        User = "scholaris";
        Group = "scholaris";
        NoNewPrivileges = true;
        ProtectSystem = "strict";
        ProtectHome = true;
        PrivateTmp = true;
        ReadWritePaths = [ dataDir ];
      };
    };

    systemd.timers.scholaris-scheduler = {
      description = "Run the Scholaris scheduler every minute";
      wantedBy = [ "timers.target" ];
      timerConfig = {
        OnCalendar = "*:*:00";
        Persistent = true;
        Unit = "scholaris-scheduler.service";
      };
    };

    # ---- Migrations (forward-only, run on deploy) -------------------------
    # Not wantedBy anything: a failed migration must stop the deploy instead of
    # letting the API serve a half-migrated schema.
    systemd.services.scholaris-migrate = {
      description = "Scholaris database migrations";
      after = [
        "network.target"
        "postgresql.service"
      ];
      unitConfig.ConditionPathExists = cfg.binary;
      environment.HOME = dataDir;
      serviceConfig = {
        Type = "oneshot";
        WorkingDirectory = dataDir;
        EnvironmentFile = "/etc/scholaris.env";
        # --force: this runs as a oneshot, with no terminal to confirm on, and
        # APP_ENV=production makes `migrate` prompt before touching the DB.
        # It also lets the command create the database if it is missing.
        ExecStart = "${cfg.binary} migrate --force";

        User = "scholaris";
        Group = "scholaris";
        NoNewPrivileges = true;
        ProtectSystem = "strict";
        ProtectHome = true;
        PrivateTmp = true;
        ReadWritePaths = [ dataDir ];
      };
    };

    # ---- Release + state directories --------------------------------------
    systemd.tmpfiles.rules = [
      "d ${appRoot} 0755 root root -"
      "d ${appRoot}/releases 0755 root root -"
      "d ${dataDir} 0750 scholaris scholaris -"
      # The web export is uploaded by the deploy job; create the directory so
      # nginx still starts before the first deploy lands. root-owned on
      # purpose: nginx runs as the nginx user and must be able to read it.
      "d ${cfg.webRoot} 0755 root root -"
    ];

    environment.systemPackages =
      [ pkgs.rsync ]
      ++ lib.optionals (cfg.enableMinio && cfg.storageProvider == "minio") [
        # `mc`, used by scholaris-minio-init to create the bucket.
        pkgs.minio-client
      ];
  };
}
