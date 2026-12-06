LDK Server's API definitions, copied from lightningdevkit/ldk-server at
d7e7a2e708664af922c53c786ad6a5df622f5dd8 (ldk-server-grpc/src/proto).
Regenerate lib/ldk/gen after changing them:

    pnpm exec protoc --plugin=protoc-gen-es=node_modules/.bin/protoc-gen-es \
      --es_out=lib/ldk/gen --es_opt=target=ts,import_extension=none \
      -I lib/ldk/proto lib/ldk/proto/*.proto
