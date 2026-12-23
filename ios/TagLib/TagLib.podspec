# Local podspec for TagLib 2.3.2 (LGPL/MPL), built from source (AD-8).
# The CocoaPods trunk only has TagLib 1.9.1, whose source repository is gone and
# which has no FLAC picture API. TagLib uses CMake; this spec replaces the
# generated config header and compiles the sources directly. No zlib: ID3v2
# frames that use compression are not read.
Pod::Spec.new do |s|
  s.name         = 'TagLib'
  s.version      = '2.3.2'
  s.summary      = 'TagLib audio meta-data library'
  s.homepage     = 'https://taglib.org'
  s.license      = { :type => 'LGPL-2.1 / MPL-1.1' }
  s.author       = 'TagLib contributors'
  s.platform     = :ios, '15.1'
  s.source       = { :git => 'https://github.com/taglib/taglib.git', :tag => 'v2.3.2', :submodules => true }

  s.prepare_command = <<-CMD
    cat > taglib/taglib_config.h <<'HDR'
#ifndef TAGLIB_TAGLIB_CONFIG_H
#define TAGLIB_TAGLIB_CONFIG_H
#define TAGLIB_WITH_APE 1
#define TAGLIB_WITH_ASF 1
#define TAGLIB_WITH_DSF 1
#define TAGLIB_WITH_MATROSKA 1
#define TAGLIB_WITH_MOD 1
#define TAGLIB_WITH_MP4 1
#define TAGLIB_WITH_RIFF 1
#define TAGLIB_WITH_SHORTEN 1
#define TAGLIB_WITH_TRUEAUDIO 1
#define TAGLIB_WITH_VORBIS 1
#endif
HDR
  CMD

  s.source_files        = 'taglib/**/*.{h,cpp}', '3rdparty/utfcpp/source/**/*.h'
  s.exclude_files       = 'taglib/CMakeLists.txt'
  s.preserve_paths      = 'taglib/**/*.tcc'
  s.public_header_files = 'taglib/**/*.h'
  s.header_mappings_dir = '.'
  s.libraries           = 'c++'
  s.requires_arc        = false

  search = '"${PODS_TARGET_SRCROOT}/taglib/**" "${PODS_TARGET_SRCROOT}/3rdparty/utfcpp/source"'
  s.pod_target_xcconfig = {
    'HEADER_SEARCH_PATHS' => search,
    'GCC_PREPROCESSOR_DEFINITIONS' => '$(inherited) TAGLIB_STATIC=1',
    'CLANG_CXX_LANGUAGE_STANDARD' => 'gnu++17',
    'CLANG_CXX_LIBRARY' => 'libc++',
  }
  s.user_target_xcconfig = {
    'HEADER_SEARCH_PATHS' => '"${PODS_ROOT}/TagLib/taglib/**"',
    'GCC_PREPROCESSOR_DEFINITIONS' => '$(inherited) TAGLIB_STATIC=1',
  }
end
