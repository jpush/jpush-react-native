#import "JPushExpoNotifications.h"
#import <UserNotifications/UserNotifications.h>
#import "RCTJPushModule.h"

static NSString *const JPushExpoInitialized = @"cn.jiguang.jpush.rn.expo.initialized";

@interface JPushExpoNotifications () <JPUSHRegisterDelegate>
@property(nonatomic, assign) BOOL registered;
@property(nonatomic, weak) id<JPushExpoClickListener> remoteListener;
@property(nonatomic, weak) id<JPushExpoClickListener> localListener;
@property(nonatomic, strong) NSMutableArray<NSNotification *> *pendingClicks;
@end

@implementation JPushExpoNotifications

+ (instancetype)shared {
    static JPushExpoNotifications *instance;
    static dispatch_once_t onceToken;
    dispatch_once(&onceToken, ^{
        instance = [JPushExpoNotifications new];
        instance.pendingClicks = [NSMutableArray array];
    });
    return instance;
}

+ (NSDictionary *)configuration {
    id config = [[NSBundle mainBundle] objectForInfoDictionaryKey:@"JPushExpo"];
    return [config isKindOfClass:[NSDictionary class]] ? config : nil;
}

+ (void)applicationDidFinishLaunching {
    // On the first launch JS decides when to initialize. On subsequent launches
    // the notification delegate must be available before UIKit finishes launch.
    if ([self configuration] && [[NSUserDefaults standardUserDefaults] boolForKey:JPushExpoInitialized]) {
        [[self shared] registerIfNeeded];
    }
}

+ (void)activateAfterInit {
    [[NSUserDefaults standardUserDefaults] setBool:YES forKey:JPushExpoInitialized];
    [[self shared] registerIfNeeded];
}

- (void)registerIfNeeded {
    // Both entry points run on the main thread.
    if (self.registered) return;
    self.registered = YES;
    JPUSHRegisterEntity *entity = [JPUSHRegisterEntity new];
    entity.types = JPAuthorizationOptionAlert | JPAuthorizationOptionBadge | JPAuthorizationOptionSound;
    if (@available(iOS 12.0, *)) entity.types |= JPAuthorizationOptionProvidesAppNotificationSettings;
    [JPUSHService registerForRemoteNotificationConfig:entity delegate:self];
    [[NSNotificationCenter defaultCenter] addObserver:self selector:@selector(customMessage:)
                                                name:kJPFNetworkDidReceiveMessageNotification object:nil];
}

+ (void)registerDeviceToken:(NSData *)token {
    if ([self shared].registered) [JPUSHService registerDeviceToken:token];
}

- (void)customMessage:(NSNotification *)notification {
    [[NSNotificationCenter defaultCenter] postNotificationName:J_CUSTOM_NOTIFICATION_EVENT object:notification.userInfo];
}

// Only one input path receives notification responses. Queue taps until the JS
// event subscription exists, including when JS init runs before addListener.
+ (void)setListener:(id<JPushExpoClickListener>)listener forLocal:(BOOL)local enabled:(BOOL)enabled {
    JPushExpoNotifications *state = [self shared];
    id<JPushExpoClickListener> current = local ? state.localListener : state.remoteListener;
    if (!enabled && current != listener) return; // An invalidated bridge may finish after its replacement.
    if (local) state.localListener = enabled ? listener : nil;
    else state.remoteListener = enabled ? listener : nil;
    if (!enabled) return;
    NSString *name = local ? J_LOCAL_NOTIFICATION_OPENED_EVENT : J_APNS_NOTIFICATION_OPENED_EVENT;
    for (NSNotification *click in [state.pendingClicks copy]) {
        if ([click.name isEqualToString:name]) {
            [state.pendingClicks removeObjectIdenticalTo:click];
            [listener deliverExpoNotificationClick:click];
        }
    }
}

- (void)jpushNotificationCenter:(UNUserNotificationCenter *)center willPresentNotification:(UNNotification *)notification
          withCompletionHandler:(void (^)(NSInteger))completionHandler API_AVAILABLE(ios(10.0)) {
    BOOL remote = [notification.request.trigger isKindOfClass:[UNPushNotificationTrigger class]];
    NSDictionary *info = notification.request.content.userInfo;
    if (remote) [JPUSHService handleRemoteNotification:info];
    [[NSNotificationCenter defaultCenter] postNotificationName:remote ? J_APNS_NOTIFICATION_ARRIVED_EVENT : J_LOCAL_NOTIFICATION_ARRIVED_EVENT object:info];
    completionHandler(UNNotificationPresentationOptionAlert | UNNotificationPresentationOptionSound | UNNotificationPresentationOptionBadge);
}

- (void)jpushNotificationCenter:(UNUserNotificationCenter *)center didReceiveNotificationResponse:(UNNotificationResponse *)response
          withCompletionHandler:(void (^)(void))completionHandler API_AVAILABLE(ios(10.0)) {
    BOOL remote = [response.notification.request.trigger isKindOfClass:[UNPushNotificationTrigger class]];
    NSDictionary *info = response.notification.request.content.userInfo;
    dispatch_async(dispatch_get_main_queue(), ^{
        if (remote) [JPUSHService handleRemoteNotification:info];
        NSString *name = remote ? J_APNS_NOTIFICATION_OPENED_EVENT : J_LOCAL_NOTIFICATION_OPENED_EVENT;
        NSNotification *click = [NSNotification notificationWithName:name object:info];
        id<JPushExpoClickListener> listener = remote ? self.remoteListener : self.localListener;
        if (listener) [listener deliverExpoNotificationClick:click];
        else [self.pendingClicks addObject:click];
        completionHandler();
    });
}

- (void)jpushNotificationCenter:(UNUserNotificationCenter *)center openSettingsForNotification:(UNNotification *)notification API_AVAILABLE(ios(12.0)) {}
- (void)jpushNotificationAuthorization:(JPAuthorizationStatus)status withInfo:(NSDictionary *)info {}

@end
