#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/// Thin Objective-C++ wrapper over TagLib (AD-8). Returns plain Foundation
/// values so Swift never touches C++ types.
@interface TagLibWrapper : NSObject

/// Reads tags and (if present) the raw embedded picture bytes.
/// Keys: title, artist, albumArtist, album, genre (NSString, optional),
/// trackNo, discNo, year, tagDurationMs (NSNumber), art (NSData, optional).
/// Returns nil and sets `error` for unreadable or damaged files.
+ (nullable NSDictionary<NSString *, id> *)readTagsAtPath:(NSString *)path
                                                    error:(NSError **)error;

@end

NS_ASSUME_NONNULL_END
