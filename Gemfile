source 'https://rubygems.org'

# CocoaPods, which the iOS build needs, pinned here so that the build does not
# depend on the gems a Mac happens to have. Install once with `bundle install`:
# the gems go to vendor/bundle (see .bundle/config) and nothing is installed
# system-wide. Expo's commands find this file and run `bundle exec pod install`
# by themselves.
ruby '>= 2.6.10'

gem 'cocoapods', '>= 1.16.2'
gem 'activesupport', '>= 6.1.7.5', '!= 7.1.0'
# From 1.3.5 on, concurrent-ruby no longer loads `logger`, and the ActiveSupport
# that runs on the Ruby shipped with macOS fails without it ("uninitialized
# constant ActiveSupport::LoggerThreadSafeLevel::Logger").
gem 'concurrent-ruby', '< 1.3.5'

# No longer part of Ruby itself from 3.4 on.
gem 'bigdecimal'
gem 'logger'
gem 'benchmark'
gem 'mutex_m'
