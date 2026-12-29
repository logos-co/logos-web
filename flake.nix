{
  description = "Nix flake development shell.";

  inputs = {
    nixpkgs.url = "nixpkgs/nixos-26.11";
  };

  outputs =
    { self, nixpkgs }:
    let
      supportedSystems = [
        "x86_64-linux"
        "aarch64-linux"
        "aarch64-darwin"
      ];
      forEachSystem = nixpkgs.lib.genAttrs supportedSystems;
      pkgsFor = forEachSystem (system: import nixpkgs { inherit system; });
    in
    rec {
      formatter = forEachSystem (system: pkgsFor.${system}.nixpkgs-fmt);

      devShells = forEachSystem (system: {
        default = pkgsFor.${system}.mkShellNoCC {
          packages = with pkgsFor.${system}.buildPackages; [
            git        # 2.56.1
            openssh    # 10.6p2
            pnpm_11    # 11.27.0
            nodejs_26  # 26.15.1
            ghp-import # 2.1.0
            perl       # v5.42.3
          ];
        };
      });
    };
}
