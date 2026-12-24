#import "TagLibWrapper.h"

#include <fileref.h>
#include <tag.h>
#include <tpropertymap.h>
#include <mpegfile.h>
#include <id3v2tag.h>
#include <attachedpictureframe.h>
#include <mp4file.h>
#include <mp4tag.h>
#include <mp4coverart.h>
#include <flacfile.h>
#include <flacpicture.h>

static NSString *_Nullable NSStringFromTL(const TagLib::String &s) {
  if (s.isEmpty()) {
    return nil;
  }
  return [NSString stringWithUTF8String:s.toCString(true)];
}

static NSString *_Nullable FirstProperty(const TagLib::PropertyMap &map, const char *key) {
  TagLib::PropertyMap::ConstIterator it = map.find(key);
  if (it == map.end() || it->second.isEmpty()) {
    return nil;
  }
  return NSStringFromTL(it->second.front());
}

/// "3/12" -> 3
static NSNumber *_Nullable LeadingNumber(NSString *_Nullable s) {
  if (s == nil) {
    return nil;
  }
  NSInteger value = [s integerValue];
  return value > 0 ? @(value) : nil;
}

@implementation TagLibWrapper

+ (nullable NSDictionary<NSString *, id> *)readTagsAtPath:(NSString *)path error:(NSError **)error {
  // Early rejection: zero-byte and sub-header files never reach the parser.
  NSDictionary<NSFileAttributeKey, id> *attrs = [[NSFileManager defaultManager] attributesOfItemAtPath:path error:nil];
  if (attrs == nil || [attrs fileSize] < 16) {
    if (error) {
      *error = [NSError errorWithDomain:@"TagLib" code:1 userInfo:@{NSLocalizedDescriptionKey : @"Unreadable or unsupported file"}];
    }
    return nil;
  }
  @try {
    return [self parseTagsAtPath:path error:error];
  } @catch (NSException *exception) {
    if (error) {
      *error = [NSError errorWithDomain:@"TagLib" code:3 userInfo:@{NSLocalizedDescriptionKey : @"Tag parser raised an exception"}];
    }
    return nil;
  }
}

+ (nullable NSDictionary<NSString *, id> *)parseTagsAtPath:(NSString *)path error:(NSError **)error {
  NSMutableDictionary<NSString *, id> *out = [NSMutableDictionary dictionary];
  try {
    TagLib::FileRef ref(path.fileSystemRepresentation);
    if (ref.isNull() || ref.tag() == NULL || !ref.file()->isValid()) {
      if (error) {
        *error = [NSError errorWithDomain:@"TagLib" code:1 userInfo:@{NSLocalizedDescriptionKey : @"Unreadable or unsupported file"}];
      }
      return nil;
    }
    TagLib::Tag *tag = ref.tag();
    TagLib::PropertyMap props = ref.file()->properties();

    NSString *title = NSStringFromTL(tag->title());
    NSString *artist = NSStringFromTL(tag->artist());
    NSString *album = NSStringFromTL(tag->album());
    NSString *genre = NSStringFromTL(tag->genre());
    NSString *albumArtist = FirstProperty(props, "ALBUMARTIST");
    NSNumber *trackNo = tag->track() > 0 ? @(tag->track()) : LeadingNumber(FirstProperty(props, "TRACKNUMBER"));
    NSNumber *discNo = LeadingNumber(FirstProperty(props, "DISCNUMBER"));

    if (title) out[@"title"] = title;
    if (artist) out[@"artist"] = artist;
    if (album) out[@"album"] = album;
    if (genre) out[@"genre"] = genre;
    if (tag->year() > 0) out[@"year"] = @(tag->year());
    if (albumArtist) out[@"albumArtist"] = albumArtist;
    if (trackNo) out[@"trackNo"] = trackNo;
    if (discNo) out[@"discNo"] = discNo;
    out[@"tagDurationMs"] = @(ref.audioProperties() ? ref.audioProperties()->lengthInMilliseconds() : 0);

    // Embedded art: MP3 (ID3v2 APIC), M4A (covr) and FLAC (picture list).
    if (TagLib::MPEG::File *mp3 = dynamic_cast<TagLib::MPEG::File *>(ref.file())) {
      if (mp3->ID3v2Tag()) {
        const TagLib::ID3v2::FrameList &frames = mp3->ID3v2Tag()->frameListMap()["APIC"];
        // Prefer the front cover (type 3), else the first usable picture.
        TagLib::ID3v2::AttachedPictureFrame *chosen = nullptr;
        for (auto *frame : frames) {
          auto *pic = dynamic_cast<TagLib::ID3v2::AttachedPictureFrame *>(frame);
          if (!pic || pic->picture().size() == 0) {
            continue;
          }
          if (pic->type() == TagLib::ID3v2::AttachedPictureFrame::FrontCover) {
            chosen = pic;
            break;
          }
          if (!chosen) {
            chosen = pic;
          }
        }
        if (chosen) {
          out[@"art"] = [NSData dataWithBytes:chosen->picture().data() length:chosen->picture().size()];
        }
      }
    } else if (TagLib::FLAC::File *flac = dynamic_cast<TagLib::FLAC::File *>(ref.file())) {
      const TagLib::List<TagLib::FLAC::Picture *> &pictures = flac->pictureList();
      TagLib::FLAC::Picture *chosen = nullptr;
      for (auto *pic : pictures) {
        if (pic->data().size() == 0) {
          continue;
        }
        if (pic->type() == TagLib::FLAC::Picture::FrontCover) {
          chosen = pic;
          break;
        }
        if (!chosen) {
          chosen = pic;
        }
      }
      if (chosen) {
        out[@"art"] = [NSData dataWithBytes:chosen->data().data() length:chosen->data().size()];
      }
    } else if (TagLib::MP4::File *m4a = dynamic_cast<TagLib::MP4::File *>(ref.file())) {
      if (m4a->tag() && m4a->tag()->itemMap().contains("covr")) {
        TagLib::MP4::CoverArtList covers = m4a->tag()->itemMap()["covr"].toCoverArtList();
        if (!covers.isEmpty() && covers.front().data().size() > 0) {
          out[@"art"] = [NSData dataWithBytes:covers.front().data().data() length:covers.front().data().size()];
        }
      }
    }
  } catch (...) {
    if (error) {
      *error = [NSError errorWithDomain:@"TagLib" code:2 userInfo:@{NSLocalizedDescriptionKey : @"Tag parser failed"}];
    }
    return nil;
  }
  return out;
}

@end
