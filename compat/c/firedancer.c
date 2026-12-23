// Reads "name<TAB>hex" lines and prints whether Firedancer's transaction parser accepts each one.
#include "src/ballet/txn/fd_txn.h"
#include <stdio.h>
#include <string.h>

int main( void ) {
  static char  line[ 65536 ];
  static uchar wire[ 32768 ];
  static uchar out[ FD_TXN_MAX_SZ ] __attribute__((aligned(8)));
  while( fgets( line, sizeof line, stdin ) ) {
    char * hex = strchr( line, '\t' ) + 1;
    ulong  n   = strcspn( hex, "\n" )/2UL;
    for( ulong i=0UL; i<n; i++ ) { uint b; sscanf( hex+2UL*i, "%2x", &b ); wire[ i ] = (uchar)b; }
    printf( "%.*s\t%s\t\n", (int)( hex-line-1 ), line, fd_txn_parse( wire, n, out, NULL ) ? "accepted" : "refused" );
  }
  return 0;
}
