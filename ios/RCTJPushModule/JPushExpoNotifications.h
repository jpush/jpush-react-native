#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@protocol JPushExpoClickListener <NSObject>
- (void)deliverExpoNotificationClick:(NSNotification *)notification;
@end

// AppDelegate hooks installed by the Expo config plugin. Ordinary RN hosts use
// their own notification delegate and do not call these methods.
@interface JPushExpoNotifications : NSObject
+ (nullable NSDictionary *)configuration;
+ (void)applicationDidFinishLaunching NS_SWIFT_NAME(applicationDidFinishLaunching());
+ (void)registerDeviceToken:(NSData *)token NS_SWIFT_NAME(registerDeviceToken(_:));
+ (void)activateAfterInit;
+ (void)setListener:(id<JPushExpoClickListener>)listener forLocal:(BOOL)local enabled:(BOOL)enabled;
@end

NS_ASSUME_NONNULL_END
