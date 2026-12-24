#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>

// Receives Open in and AirDrop files and copies them into Documents (E02-REQ-29 to 43).
@interface RCT_EXTERN_MODULE (IncomingFiles, RCTEventEmitter)

RCT_EXTERN_METHOD(takePending : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(startAccess : (NSString *)id resolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(stopAccess : (NSString *)id resolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(release : (NSArray<NSString *> *)ids resolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(copyIn : (NSString *)id tempPath : (NSString *)tempPath resolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(moveInto : (NSString *)tempPath destPath : (NSString *)destPath replace : (BOOL)replace resolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(removeFile : (NSString *)relativePath resolver : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)

@end
