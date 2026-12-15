// swift-tools-version:5.9
// AdMob aracılık (mediation) adaptörü: Unity Ads.
// Capacitor bu dosyayı yönetmez; `npx cap sync` üzerine yazmaz.
import PackageDescription

let package = Package(
    name: "AdMediation",
    platforms: [.iOS(.v15)],
    products: [
        .library(name: "AdMediation", targets: ["AdMediation"])
    ],
    dependencies: [
        // Unity Ads adaptörü 4.21.0.0
        .package(url: "https://github.com/googleads/googleads-mobile-ios-mediation-unity.git",
                 revision: "188967a5c062987496cd276b83dc25e84f87d9a6"),
    ],
    targets: [
        .target(
            name: "AdMediation",
            dependencies: [
                .product(name: "UnityAdapterTarget", package: "googleads-mobile-ios-mediation-unity"),
            ]
        )
    ]
)
