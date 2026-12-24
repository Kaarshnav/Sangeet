#import <React/RCTBridgeModule.h>

// Exposes the Swift TagReaderModule class to JavaScript (AD-8).
@interface RCT_EXTERN_MODULE (TagReader, NSObject)

RCT_EXTERN_METHOD(getDocumentsPath : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(listAudioFiles : (nonnull NSNumber *)maxDepth resolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(listDirectory : (NSString *)relativePath resolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(statFile : (NSString *)relativePath resolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(readTags : (NSString *)relativePath resolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(memoryFootprintBytes : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(clearArtCache : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)

@end
