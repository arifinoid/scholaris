{
  description = "Scholaris — NixOS modules";

  outputs = { self }: {
    nixosModules = {
      scholaris = import ./deploy/nixos/scholaris.nix;
    };
  };
}
